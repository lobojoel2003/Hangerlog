// Offline strategy
//   app shell (build output, static files)  precached on install
//   pages and __data.json                   network first, cached copy when offline
//   /photos/*                               cache first (photos never change)
//   cross-origin map style, tiles, glyphs   cache first, refreshed in the background
//   queued bolt reports                     sent on Background Sync where supported
//
// Type-checked against the WebWorker lib by ./tsconfig.json (`npm run check`).

import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self as sw } from '$app/service-worker';
import { MAP_CACHE, PAGE_CACHE, PHOTO_CACHE } from '#lib/offline/caches.ts';
import { flushOutbox } from '#lib/offline/outbox.ts';

const SHELL_CACHE = `hangerlog-shell-${version}`;
// Manifest paths are relative to the app's base path; resolve them against the worker's scope.
const SHELL = [...immutable, ...assets, ...prerendered].map(
	({ path }) => new URL(path, sw.registration.scope).pathname
);
// Public runtime settings that every page imports. It is generated per server start, so it is
// fetched network-first and kept for offline use rather than precached as immutable.
const RUNTIME_ENV = new URL('_app/env.js', sw.registration.scope).pathname;
const MAX_MAP_ENTRIES = 6000;

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(SHELL_CACHE)
			.then((c) => c.addAll([...SHELL, RUNTIME_ENV]))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keep = new Set([SHELL_CACHE, PAGE_CACHE, PHOTO_CACHE, MAP_CACHE]);
			for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
			await sw.clients.claim();
		})()
	);
});

async function trimMapCache() {
	const cache = await caches.open(MAP_CACHE);
	const keys = await cache.keys();
	const excess = keys.length - MAX_MAP_ENTRIES;
	for (let i = 0; i < excess; i++) await cache.delete(keys[i]);
}

async function networkFirst(
	request: Request,
	cacheName: string,
	cacheKey?: string
): Promise<Response> {
	const cache = await caches.open(cacheName);
	try {
		const res = await fetch(request);
		if (res.ok && res.type === 'basic') cache.put(cacheKey ?? request, res.clone());
		return res;
	} catch (err) {
		const hit =
			(await cache.match(cacheKey ?? request, { ignoreSearch: true })) ??
			(await caches.match(cacheKey ?? request, { ignoreSearch: true }));
		if (hit) return hit;
		throw err;
	}
}

async function cacheFirst(
	request: Request,
	cacheName: string,
	revalidate = false
): Promise<Response> {
	const cache = await caches.open(cacheName);
	const hit = await cache.match(request);
	const refresh = fetch(request)
		.then((res) => {
			if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
			return res;
		})
		.catch(() => undefined);
	if (hit) {
		if (revalidate) refresh.then(() => undefined);
		return hit;
	}
	const res = await refresh;
	if (res) return res;
	return new Response('', { status: 504, statusText: 'Offline' });
}

function offlinePage(): Promise<Response> {
	return caches.match('/offline').then(
		(r) =>
			r ??
			new Response('<h1>Offline</h1><p>This page has not been saved for offline use.</p>', {
				headers: { 'content-type': 'text/html' }
			})
	);
}

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);

	if (url.origin !== sw.location.origin) {
		if (url.protocol.startsWith('http')) {
			event.respondWith(
				cacheFirst(request, MAP_CACHE, true).finally(() => {
					if (Math.random() < 0.01) trimMapCache();
				})
			);
		}
		return;
	}

	if (url.pathname === RUNTIME_ENV) {
		event.respondWith(networkFirst(request, SHELL_CACHE));
		return;
	}

	if (SHELL.includes(url.pathname)) {
		event.respondWith(caches.match(url.pathname).then((r) => r ?? fetch(request)));
		return;
	}

	if (url.pathname.startsWith('/photos/')) {
		event.respondWith(cacheFirst(request, PHOTO_CACHE));
		return;
	}

	if (url.pathname.startsWith('/api/')) return; // live data only

	if (url.pathname.endsWith('/__data.json')) {
		const key = url.origin + url.pathname;
		event.respondWith(networkFirst(request, PAGE_CACHE, key));
		return;
	}

	if (request.mode === 'navigate') {
		const key = url.origin + url.pathname;
		event.respondWith(networkFirst(request, PAGE_CACHE, key).catch(() => offlinePage()));
	}
});

sw.addEventListener('sync', (event: Event) => {
	const e = event as ExtendableEvent & { tag: string };
	if (e.tag !== 'hangerlog-outbox') return;
	e.waitUntil(
		flushOutbox().then(async (result) => {
			if (result.sent > 0) {
				for (const client of await sw.clients.matchAll()) {
					client.postMessage({ type: 'outbox-synced', ...result });
				}
			}
			if (result.remaining > 0 && result.failed === 0) throw new Error('retry later');
		})
	);
});
