import { db } from '#lib/server/db.ts';
import { DATA_ATTRIBUTION, DATA_LICENSE, exportRows } from '#lib/server/export.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const rows = await exportRows(db());
	const body = {
		type: 'FeatureCollection',
		license: DATA_LICENSE,
		attribution: DATA_ATTRIBUTION,
		generated: new Date().toISOString(),
		features: rows
			.filter((r) => r.route.lng !== null && r.route.lat !== null)
			.map(({ bolt, route }) => ({
				type: 'Feature',
				id: bolt.id,
				geometry: { type: 'Point', coordinates: [route.lng, route.lat] },
				properties: {
					crag: route.crag_name,
					route: route.name,
					grade: route.grade,
					route_url: `${url.origin}/crags/${route.crag_slug}/routes/${route.slug}`,
					openbeta_uuid: route.openbeta_uuid,
					position: bolt.position,
					kind: bolt.kind,
					condition: bolt.risk.band,
					hazard: bolt.risk.hazard,
					open_reports: bolt.openReports.length,
					installed_on: bolt.hardware?.installedOn ?? null,
					steel_grade: bolt.hardware?.steelGrade ?? null,
					method: bolt.hardware?.method ?? null,
					brand: bolt.hardware?.brand ?? null,
					last_inspected: bolt.lastInspected
				}
			}))
	};
	return new Response(JSON.stringify(body), {
		headers: {
			'content-type': 'application/geo+json',
			'content-disposition': 'inline; filename="hangerlog-bolts.geojson"',
			'cache-control': 'public, max-age=300'
		}
	});
};
