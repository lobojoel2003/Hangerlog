import { buildGrantReport, grantReportCsv } from '#lib/grant-report.ts';
import { db } from '#lib/server/db.ts';
import { loadInstallationRows } from '#lib/server/grant.ts';
import { parseGrantFilter } from '#lib/server/grant-filter.ts';
import { assertAction } from '#lib/server/guards.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	assertAction(event, 'view-grant-report');
	const filter = await parseGrantFilter(event.url);
	const report = buildGrantReport(await loadInstallationRows(db(), filter), filter);
	const name = `hangerlog-grant-report-${filter.from ?? 'start'}-to-${filter.to ?? 'today'}.csv`;
	return new Response(grantReportCsv(report), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${name}"`
		}
	});
};
