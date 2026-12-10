import type { Sql } from './db';
import { loadScoredBolts } from './health';

export const DATA_LICENSE = 'CC-BY-4.0';
export const DATA_ATTRIBUTION = 'Bolt condition data from Hangerlog contributors (CC BY 4.0)';

/** One row per bolt with its route, location, current hardware and computed condition. */
export async function exportRows(sql: Sql) {
	const [bolts, routes] = await Promise.all([
		loadScoredBolts(sql, { all: true }),
		sql<
			{
				id: string;
				name: string;
				slug: string;
				grade: string | null;
				crag_name: string;
				crag_slug: string;
				lng: number | null;
				lat: number | null;
				openbeta_uuid: string | null;
			}[]
		>`
			SELECT r.id, r.name, r.slug, r.grade, c.name AS crag_name, c.slug AS crag_slug,
				COALESCE(ST_X(r.location::geometry), ST_X(c.location::geometry)) AS lng,
				COALESCE(ST_Y(r.location::geometry), ST_Y(c.location::geometry)) AS lat,
				r.openbeta_uuid
			FROM routes r JOIN crags c ON c.id = r.crag_id
		`
	]);
	const byId = new Map(routes.map((r) => [r.id, r]));
	return bolts.map((b) => ({ bolt: b, route: byId.get(b.routeId)! }));
}
