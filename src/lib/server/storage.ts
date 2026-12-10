// Photo storage. "local" keeps files on disk (development, small installs);
// "s3" talks to any S3-compatible service: AWS S3, Cloudflare R2, Backblaze B2, MinIO.

import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
	S3_ACCESS_KEY_ID,
	S3_BUCKET,
	S3_ENDPOINT,
	S3_FORCE_PATH_STYLE,
	S3_REGION,
	S3_SECRET_ACCESS_KEY,
	STORAGE_DRIVER,
	UPLOAD_DIR
} from '$app/env/private';
import type { Sql } from './db';

export interface StoredObject {
	body: Uint8Array;
	contentType: string;
}

export interface StorageDriver {
	put(key: string, body: Uint8Array, contentType: string): Promise<void>;
	get(key: string): Promise<StoredObject | null>;
	delete(key: string): Promise<void>;
}

class LocalStorage implements StorageDriver {
	constructor(private root: string) {}

	private file(key: string) {
		const resolved = path.resolve(this.root, key);
		if (!resolved.startsWith(path.resolve(this.root) + path.sep)) throw new Error('Invalid key');
		return resolved;
	}

	async put(key: string, body: Uint8Array, contentType: string) {
		const file = this.file(key);
		await mkdir(path.dirname(file), { recursive: true });
		await writeFile(file, body);
		await writeFile(`${file}.type`, contentType);
	}

	async get(key: string): Promise<StoredObject | null> {
		try {
			const file = this.file(key);
			const [body, type] = await Promise.all([
				readFile(file),
				readFile(`${file}.type`, 'utf8').catch(() => 'application/octet-stream')
			]);
			return { body: new Uint8Array(body), contentType: type };
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
			throw err;
		}
	}

	async delete(key: string) {
		await unlink(this.file(key)).catch(() => {});
		await unlink(`${this.file(key)}.type`).catch(() => {});
	}
}

class S3Storage implements StorageDriver {
	private clientPromise: Promise<import('@aws-sdk/client-s3').S3Client>;
	private sdk = import('@aws-sdk/client-s3');

	constructor(private bucket: string) {
		this.clientPromise = this.sdk.then(
			({ S3Client }) =>
				new S3Client({
					region: S3_REGION,
					endpoint: S3_ENDPOINT,
					forcePathStyle: S3_FORCE_PATH_STYLE,
					credentials:
						S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY
							? { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY }
							: undefined
				})
		);
	}

	async put(key: string, body: Uint8Array, contentType: string) {
		const { PutObjectCommand } = await this.sdk;
		const client = await this.clientPromise;
		await client.send(
			new PutObjectCommand({
				Bucket: this.bucket,
				Key: key,
				Body: body,
				ContentType: contentType,
				CacheControl: 'public, max-age=31536000, immutable'
			})
		);
	}

	async get(key: string): Promise<StoredObject | null> {
		const { GetObjectCommand } = await this.sdk;
		const client = await this.clientPromise;
		try {
			const res = await client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
			if (!res.Body) return null;
			return {
				body: await res.Body.transformToByteArray(),
				contentType: res.ContentType ?? 'application/octet-stream'
			};
		} catch (err) {
			if ((err as { name?: string }).name === 'NoSuchKey') return null;
			throw err;
		}
	}

	async delete(key: string) {
		const { DeleteObjectCommand } = await this.sdk;
		const client = await this.clientPromise;
		await client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
	}
}

let driver: StorageDriver | null = null;

export function storage(): StorageDriver {
	if (!driver) {
		if (STORAGE_DRIVER === 's3') {
			if (!S3_BUCKET) throw new Error('S3_BUCKET is required when STORAGE_DRIVER=s3');
			driver = new S3Storage(S3_BUCKET);
		} else {
			driver = new LocalStorage(path.resolve(UPLOAD_DIR));
		}
	}
	return driver;
}

export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};

/** Sniffs magic bytes so a renamed file cannot pass as an image. */
export function sniffImageType(bytes: Uint8Array): string | null {
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
	if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
		return 'image/png';
	if (
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	)
		return 'image/webp';
	return null;
}

export class PhotoError extends Error {}

/** Stores an uploaded image and returns the new photo id. */
export async function savePhoto(
	sql: Sql,
	file: File,
	uploadedBy: string | null,
	dims?: { width?: number | null; height?: number | null }
): Promise<string> {
	if (file.size === 0) throw new PhotoError('The photo is empty');
	if (file.size > MAX_PHOTO_BYTES) throw new PhotoError('Photos must be smaller than 12 MB');
	const bytes = new Uint8Array(await file.arrayBuffer());
	const type = sniffImageType(bytes);
	if (!type || !ALLOWED_TYPES[type]) throw new PhotoError('Photos must be JPEG, PNG or WebP');

	const id = randomUUID();
	const now = new Date();
	const key = `photos/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${id}.${ALLOWED_TYPES[type]}`;
	await storage().put(key, bytes, type);
	const width = dims?.width && dims.width > 0 ? Math.round(dims.width) : null;
	const height = dims?.height && dims.height > 0 ? Math.round(dims.height) : null;
	await sql`
		INSERT INTO photos (id, storage_key, content_type, width, height, bytes, uploaded_by)
		VALUES (${id}, ${key}, ${type}, ${width}, ${height}, ${bytes.byteLength}, ${uploadedBy})
	`;
	return id;
}
