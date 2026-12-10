import { toCsv } from '#lib/csv.ts';
import { db } from '#lib/server/db.ts';
import { exportRows } from '#lib/server/export.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const rows = await exportRows(db());
	const csv = toCsv(
		[
			'crag',
			'route',
			'grade',
			'position',
			'kind',
			'condition',
			'hazard',
			'open_reports',
			'installed_on',
			'steel_grade',
			'method',
			'brand',
			'last_inspected',
			'lng',
			'lat',
			'openbeta_uuid'
		],
		rows.map(({ bolt, route }) => [
			route.crag_name,
			route.name,
			route.grade,
			bolt.position,
			bolt.kind,
			bolt.risk.band,
			bolt.risk.hazard,
			bolt.openReports.length,
			bolt.hardware?.installedOn,
			bolt.hardware?.steelGrade,
			bolt.hardware?.method,
			bolt.hardware?.brand,
			bolt.lastInspected,
			route.lng,
			route.lat,
			route.openbeta_uuid
		])
	);
	return new Response('# Hangerlog bolt data, licensed CC BY 4.0\r\n' + csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="hangerlog-bolts.csv"'
		}
	});
};
