// Slippy-map tile math used to pre-download basemap tiles for offline use at the crag.

export type BBox = [west: number, south: number, east: number, north: number];

export function lonToTileX(lon: number, z: number): number {
	const n = 2 ** z;
	return Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n)));
}

export function latToTileY(lat: number, z: number): number {
	const n = 2 ** z;
	const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
	const rad = (clamped * Math.PI) / 180;
	const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
	return Math.min(n - 1, Math.max(0, y));
}

export interface Tile {
	z: number;
	x: number;
	y: number;
}

export function tilesForBBox(bbox: BBox, minZoom: number, maxZoom: number): Tile[] {
	const [west, south, east, north] = bbox;
	const tiles: Tile[] = [];
	for (let z = minZoom; z <= maxZoom; z++) {
		const x0 = lonToTileX(west, z);
		const x1 = lonToTileX(east, z);
		const y0 = latToTileY(north, z);
		const y1 = latToTileY(south, z);
		for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push({ z, x, y });
	}
	return tiles;
}

/** Expands a point to a box roughly `km` kilometres on each side. */
export function bboxAround(lon: number, lat: number, km: number): BBox {
	const dLat = km / 111.32;
	const dLon = km / (111.32 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
	return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

/** Bounding box around a set of points with a margin in km. */
export function bboxOf(points: [number, number][], marginKm = 1): BBox | null {
	if (points.length === 0) return null;
	let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
	for (const [lon, lat] of points) {
		w = Math.min(w, lon);
		e = Math.max(e, lon);
		s = Math.min(s, lat);
		n = Math.max(n, lat);
	}
	const [w2, s2] = bboxAround(w, s, marginKm);
	const [, , e2, n2] = bboxAround(e, n, marginKm);
	return [w2, s2, e2, n2];
}

export function fillTemplate(template: string, t: Tile): string {
	return template
		.replace('{z}', String(t.z))
		.replace('{x}', String(t.x))
		.replace('{y}', String(t.y));
}
