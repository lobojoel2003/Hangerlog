import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { isUuid } from '#lib/server/form.ts';
import { storage } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	if (!isUuid(params.id)) error(404, 'Photo not found');
	const [photo] = await db()`SELECT storage_key FROM photos WHERE id = ${params.id}`;
	if (!photo) error(404, 'Photo not found');
	const obj = await storage().get(photo.storage_key);
	if (!obj) error(404, 'Photo not found');
	return new Response(obj.body as BodyInit, {
		headers: {
			'content-type': obj.contentType,
			'cache-control': 'public, max-age=31536000, immutable',
			'content-length': String(obj.body.byteLength)
		}
	});
};
