// Reports filed without signal wait in IndexedDB and are sent when the phone is back online.
// Shared by the page and the service worker (Background Sync), so it only uses web APIs.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export interface QueuedReport {
	clientId: string;
	boltId: string;
	/** Human label shown in the outbox, e.g. "Tamarack Wall · Rust Never Sleeps · Bolt 3" */
	label: string;
	fields: Record<string, string>;
	photo?: Blob;
	queuedAt: number;
	attempts: number;
	lastError?: string;
}

interface OutboxDB extends DBSchema {
	outbox: { key: string; value: QueuedReport };
}

let dbPromise: Promise<IDBPDatabase<OutboxDB>> | null = null;

function db() {
	if (!dbPromise) {
		dbPromise = openDB<OutboxDB>('hangerlog', 1, {
			upgrade(d) {
				d.createObjectStore('outbox', { keyPath: 'clientId' });
			}
		});
	}
	return dbPromise;
}

export async function queueReport(r: Omit<QueuedReport, 'queuedAt' | 'attempts'>) {
	await (await db()).put('outbox', { ...r, queuedAt: Date.now(), attempts: 0 });
}

export async function listQueued(): Promise<QueuedReport[]> {
	return (await (await db()).getAll('outbox')).sort((a, b) => a.queuedAt - b.queuedAt);
}

export async function countQueued(): Promise<number> {
	return (await db()).count('outbox');
}

export async function removeQueued(clientId: string) {
	await (await db()).delete('outbox', clientId);
}

export function reportFormData(r: Pick<QueuedReport, 'clientId' | 'fields' | 'photo'>): FormData {
	const fd = new FormData();
	for (const [k, v] of Object.entries(r.fields)) fd.set(k, v);
	fd.set('clientId', r.clientId);
	if (r.photo) fd.set('photo', r.photo, 'photo.jpg');
	return fd;
}

export function reportUrl(boltId: string) {
	return `/api/bolts/${boltId}/reports`;
}

export type FlushResult = { sent: number; failed: number; remaining: number };

let flushing: Promise<FlushResult> | null = null;

/** Sends every queued report. Stops at the first network error; keeps rejected ones with the error. */
export function flushOutbox(): Promise<FlushResult> {
	if (!flushing) flushing = doFlush().finally(() => (flushing = null));
	return flushing;
}

async function doFlush(): Promise<FlushResult> {
	const d = await db();
	const queued = await listQueued();
	let sent = 0;
	let failed = 0;
	for (const r of queued) {
		let res: Response;
		try {
			res = await fetch(reportUrl(r.boltId), {
				method: 'POST',
				body: reportFormData(r),
				credentials: 'same-origin',
				headers: { accept: 'application/json' }
			});
		} catch {
			break; // still offline
		}
		if (res.ok) {
			await d.delete('outbox', r.clientId);
			sent++;
		} else if (res.status >= 500 || res.status === 429) {
			break; // try again later
		} else {
			const body = (await res.json().catch(() => null)) as { message?: string } | null;
			await d.put('outbox', {
				...r,
				attempts: r.attempts + 1,
				lastError: body?.message ?? `Rejected (${res.status})`
			});
			failed++;
		}
	}
	return { sent, failed, remaining: await d.count('outbox') };
}
