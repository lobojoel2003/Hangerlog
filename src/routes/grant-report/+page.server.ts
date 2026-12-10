import { buildGrantReport } from '$lib/grant-report';
import { db } from '$lib/server/db';
import { loadInstallationRows } from '$lib/server/grant';
import { parseGrantFilter } from '$lib/server/grant-filter';
import { requireAction } from '$lib/server/guards';
import { fundingSources } from '$lib/server/queries';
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
