import { buildGrantReport } from '#lib/grant-report.ts';
import { db } from '#lib/server/db.ts';
import { loadInstallationRows } from '#lib/server/grant.ts';
import { parseGrantFilter } from '#lib/server/grant-filter.ts';
import { requireAction } from '#lib/server/guards.ts';
import { fundingSources } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'view-grant-report');
	const sql = db();
	const filter = await parseGrantFilter(event.url);
	const [rows, funding, crags, [org]] = await Promise.all([
		loadInstallationRows(sql, filter),
		fundingSources(sql),
		sql<{ slug: string; name: string }[]>`SELECT slug, name FROM crags ORDER BY name`,
		sql<{ name: string }[]>`SELECT name FROM organizations ORDER BY created_at LIMIT 1`
	]);
	return {
		report: buildGrantReport(rows, filter),
		filter,
		fundingSources: funding,
		crags,
		organization: org?.name ?? null
	};
};
