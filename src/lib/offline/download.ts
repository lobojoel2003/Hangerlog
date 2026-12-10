// "Save for offline": caches a crag's pages, data, topo photos and basemap tiles
// so the whole crag works with no signal at the base of the wall.

import { fillTemplate, tilesForBBox, type BBox } from '#lib/tiles.ts';
import { MAP_CACHE, PAGE_CACHE, PHOTO_CACHE } from './caches';

export interface OfflineManifest {
	crag: { slug: string; name: string };
	pages: string[];
	photos: string[];
	bbox: BBox | null;
}

export interface SavedCrag {
	slug: string;
	name: string;
	savedAt: string;
	pages: number;
	photos: number;
	tiles: number;
	failed: number;
}

const STORAGE_KEY = 'hangerlog:saved-crags';
const MAX_TILES = 1500;

export function savedCrags(): Record<string, SavedCrag> {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
	} catch {
		return {};
	}
}

function remember(s: SavedCrag) {
	const all = savedCrags();
	all[s.slug] = s;
	localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function forget(slug: string) {
	const all = savedCrags();
	delete all[slug];
	localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
	let i = 0;
	const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
		while (i < items.length) await fn(items[i++]);
	});
	await Promise.all(workers);
}

interface StyleJson {
	sources?: Record<string, { type: string; url?: string; tiles?: string[]; maxzoom?: number }>;
	sprite?: string | { id: string; url: string }[];
	glyphs?: string;
	layers?: { layout?: { 'text-font'?: unknown } }[];
}

/** Lists every URL the basemap needs for this box: style, sprites, glyphs and tiles. */
export async function mapUrls(
	styleUrl: string,
	bbox: BBox,
	minZoom = 10,
	maxZoom = 15
): Promise<string[]> {
	const urls = new Set<string>([styleUrl]);
	const style = (await (await fetch(styleUrl)).json()) as StyleJson;

	const sprites =
		typeof style.sprite === 'string' ? [style.sprite] : (style.sprite ?? []).map((s) => s.url);
	for (const s of sprites) {
		for (const suffix of ['.json', '.png', '@2x.json', '@2x.png']) urls.add(s + suffix);
	}

	if (style.glyphs) {
		const stacks = new Set<string>();
		for (const l of style.layers ?? []) {
			const f = l.layout?.['text-font'];
			if (Array.isArray(f) && f.every((x) => typeof x === 'string')) stacks.add(f.join(','));
		}
		for (const stack of stacks) {
			for (const range of ['0-255', '256-511', '8192-8447']) {
				urls.add(
					style.glyphs.replace('{fontstack}', encodeURIComponent(stack)).replace('{range}', range)
				);
			}
		}
	}

	const tiles: string[] = [];
	for (const source of Object.values(style.sources ?? {})) {
		if (!['vector', 'raster', 'raster-dem'].includes(source.type)) continue;
		let templates = source.tiles;
		let srcMax = source.maxzoom ?? 14;
		if (!templates && source.url) {
			urls.add(source.url);
			const tj = (await (await fetch(source.url)).json()) as { tiles?: string[]; maxzoom?: number };
			templates = tj.tiles;
			srcMax = tj.maxzoom ?? srcMax;
		}
		if (!templates?.length) continue;
		for (const t of tilesForBBox(bbox, minZoom, Math.min(maxZoom, srcMax))) {
			tiles.push(fillTemplate(templates[(t.x + t.y) % templates.length], t));
		}
	}
	for (const t of tiles.slice(0, MAX_TILES)) urls.add(t);
	return [...urls];
}

export async function saveCragOffline(
	slug: string,
	styleUrl: string | null,
	onProgress: (done: number, total: number) => void
): Promise<SavedCrag> {
	if (!('caches' in window)) throw new Error('This browser cannot store pages for offline use');
	const manifest = (await (await fetch(`/api/crags/${slug}/offline`)).json()) as OfflineManifest;

	let mapList: string[] = [];
	if (styleUrl && manifest.bbox) {
		try {
			mapList = await mapUrls(styleUrl, manifest.bbox);
		} catch {
			mapList = []; // basemap unreachable; pages and photos still work
		}
	}

	const [pageCache, photoCache, mapCache] = await Promise.all([
		caches.open(PAGE_CACHE),
		caches.open(PHOTO_CACHE),
		caches.open(MAP_CACHE)
	]);

	type Job = { url: string; cache: Cache; key?: string };
	const jobs: Job[] = [];
	for (const page of manifest.pages) {
		jobs.push({ url: page, cache: pageCache });
		const dataUrl = `${page.replace(/\/$/, '')}/__data.json`;
		jobs.push({ url: dataUrl, cache: pageCache });
	}
	for (const p of manifest.photos) jobs.push({ url: p, cache: photoCache });
	for (const m of mapList) jobs.push({ url: m, cache: mapCache });

	let done = 0;
	let failed = 0;
	onProgress(0, jobs.length);
	await pool(jobs, 6, async (job) => {
		try {
			const res = await fetch(job.url, { credentials: 'same-origin', cache: 'no-cache' });
			if (res.ok) await job.cache.put(job.url, res);
			else failed++;
		} catch {
			failed++;
		}
		onProgress(++done, jobs.length);
	});

	const saved: SavedCrag = {
		slug,
		name: manifest.crag.name,
		savedAt: new Date().toISOString(),
		pages: manifest.pages.length,
		photos: manifest.photos.length,
		tiles: mapList.length,
		failed
	};
	remember(saved);
	return saved;
}
