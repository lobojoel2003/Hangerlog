import { db } from '#lib/server/db.ts';
import { listCrags, recentActivity, workQueue } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const sql = db();
	const [crags, queue, activity, [totals]] = await Promise.all([
		listCrags(sql),
		workQueue(sql, { limit: 6 }),
		recentActivity(sql, 8),
		sql<{ open_reports: number; replaced_this_year: number; inspected_30d: number }[]>`
			SELECT
				(SELECT count(*) FROM bolt_reports WHERE status IN ('open','acknowledged') AND issue <> 'ok')::int AS open_reports,
				(SELECT count(*) FROM installations WHERE NOT is_original AND installed_on >= date_trunc('year', now()))::int AS replaced_this_year,
				(SELECT count(DISTINCT bolt_id) FROM bolt_reports WHERE observed_on >= CURRENT_DATE - 30)::int AS inspected_30d
		`
	]);
	return { crags, queue, activity, totals };
};
