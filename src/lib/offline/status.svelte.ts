// Reactive connectivity + outbox state shared across the UI.

import { browser } from '$app/env';
import { countQueued, flushOutbox } from './outbox';

export const connectivity = $state({
	online: true,
	queued: 0,
	syncing: false,
	lastResult: null as null | { sent: number; failed: number; remaining: number },
	swReady: false
});

export async function refreshQueued() {
	if (!browser) return;
	try {
		connectivity.queued = await countQueued();
	} catch {
		connectivity.queued = 0;
	}
}

export async function syncNow() {
	if (!browser || connectivity.syncing) return;
	connectivity.syncing = true;
	try {
		connectivity.lastResult = await flushOutbox();
		connectivity.queued = connectivity.lastResult.remaining;
	} finally {
		connectivity.syncing = false;
	}
}

let started = false;

export function startOffline(onSynced?: () => void) {
	if (!browser || started) return;
	started = true;
	connectivity.online = navigator.onLine;
	window.addEventListener('online', async () => {
		connectivity.online = true;
		await syncNow();
		if ((connectivity.lastResult?.sent ?? 0) > 0) onSynced?.();
	});
	window.addEventListener('offline', () => (connectivity.online = false));

	if ('serviceWorker' in navigator && !import.meta.env.DEV) {
		navigator.serviceWorker
			// SvelteKit 3 builds the worker as an ES module, so it must be registered as one.
			.register('/service-worker.js', { type: 'module' })
			.then(() => navigator.serviceWorker.ready)
			.then(() => (connectivity.swReady = true))
			.catch((err) => console.warn('Service worker registration failed', err));
		navigator.serviceWorker.addEventListener('message', (e) => {
			if (e.data?.type === 'outbox-synced') {
				refreshQueued();
				onSynced?.();
			}
		});
	}

	refreshQueued().then(() => {
		if (connectivity.queued > 0 && navigator.onLine) syncNow();
	});
}

/** Ask the service worker to retry the outbox when signal returns, even if the tab is closed. */
export async function requestBackgroundSync() {
	try {
		// getRegistration() resolves to undefined when no worker is installed, whereas
		// `serviceWorker.ready` would wait forever and leave the report form spinning.
		const reg = await navigator.serviceWorker?.getRegistration();
		const sync = (
			reg as
				| (ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } })
				| undefined
		)?.sync;
		await sync?.register('hangerlog-outbox');
	} catch {
		// Background Sync is not supported everywhere (Safari, Firefox); the online listener covers it.
	}
}
