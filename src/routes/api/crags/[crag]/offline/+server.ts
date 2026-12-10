import { error, json } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { bboxAround, bboxOf } from '#lib/tiles.ts';
import type { RequestHandler } from './$types';

/** Everything a phone needs to use this crag with no signal. */
export const GET: RequestHandler = async ({ params }) => {
	const sql = db();
	const [crag] = await sql`
		SELECT id, slug, name, ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat
		FROM crags WHERE slug = ${params.crag}
	`;
	if (!crag) error(404, 'Crag not found');
	const routes = await sql`
		SELECT r.slug, ST_X(r.location::geometry) AS lng, ST_Y(r.location::geometry) AS lat
		FROM routes r WHERE r.crag_id = ${crag.id}
	`;
	const photos = await sql`
		SELECT DISTINCT p.id FROM photos p
		WHERE p.id IN (SELECT topo_photo_id FROM routes WHERE crag_id = ${crag.id})
		   OR p.id IN (
			SELECT br.photo_id FROM bolt_reports br JOIN bolts b ON b.id = br.bolt_id
			JOIN routes r ON r.id = b.route_id WHERE r.crag_id = ${crag.id}
		   )
	`;
	const points = routes
		.filter((r) => r.lng !== null && r.lat !== null)
		.map((r) => [r.lng, r.lat] as [number, number]);
	const bbox =
		bboxOf(points, 1.5) ??
		(crag.lng !== null && crag.lat !== null ? bboxAround(crag.lng, crag.lat, 2) : null);

	return json(
		{
			crag: { slug: crag.slug, name: crag.name },
			pages: [
				'/',
				'/work',
				`/crags/${crag.slug}`,
				...routes.map((r) => `/crags/${crag.slug}/routes/${r.slug}`)
			],
			photos: photos.map((p) => `/photos/${p.id}`),
			bbox
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
