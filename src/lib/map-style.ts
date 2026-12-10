// Basemap helpers. When the vector tile server is unreachable (no signal at the crag and
// tiles not downloaded) the map falls back to a plain "topo sheet" so crags still show.

import type { StyleSpecification } from 'maplibre-gl';

export const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** PUBLIC_MAP_STYLE_URL, the OpenFreeMap default when unset, or null when set to "none". */
export function mapStyleUrl(configured: string | undefined): string | null {
	if (configured === 'none') return null;
	return configured || DEFAULT_STYLE_URL;
}

/** Returns the style URL if it can be loaded (from network or the offline cache), else null. */
export async function resolveStyle(url: string | null, timeoutMs = 4000): Promise<string | null> {
	if (!url) return null;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch(url, { signal: controller.signal });
		if (!res.ok) return null;
		await res.json();
		return url;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

export function fallbackStyle(): StyleSpecification {
	return {
		version: 8,
		sources: {},
		layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#ebe6da' } }]
	};
}

/**
 * A seamless 256×256 tile of wavy contour lines, drawn procedurally so it needs no network.
 * Every wave has an integer number of periods across the tile, so the edges line up.
 */
export function contourPattern(size = 256): ImageData {
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#ece7db';
	ctx.fillRect(0, 0, size, size);

	const spacing = 16;
	const n = size / spacing;
	// Phases repeat every n lines, so line -1 matches line n-1 and the tile wraps vertically too.
	for (let i = -1; i <= n; i++) {
		const base = i * spacing + spacing / 2;
		const k = (Math.PI * 2 * (((i % n) + n) % n)) / n;
		ctx.beginPath();
		for (let x = 0; x <= size; x += 2) {
			const t = (x / size) * Math.PI * 2;
			const y =
				base + 5 * Math.sin(t + k) + 3 * Math.sin(2 * t + 2 * k) + 1.5 * Math.sin(3 * t + k);
			if (x === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		const index = ((i % 4) + 4) % 4 === 0; // every 4th line is an index contour
		ctx.strokeStyle = index ? 'rgba(160,140,105,0.55)' : 'rgba(170,150,115,0.28)';
		ctx.lineWidth = index ? 1.6 : 1;
		ctx.stroke();
	}
	return ctx.getImageData(0, 0, size, size);
}
