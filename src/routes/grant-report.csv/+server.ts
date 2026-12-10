import { buildGrantReport, grantReportCsv } from '$lib/grant-report';
import { db } from '$lib/server/db';
import { loadInstallationRows } from '$lib/server/grant';
import { parseGrantFilter } from '$lib/server/grant-filter';
import { assertAction } from '$lib/server/guards';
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
