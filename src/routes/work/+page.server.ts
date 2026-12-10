import { db } from '#lib/server/db.ts';
import { openReports, workQueue } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const sql = db();
	const crags = await sql<
		{ id: string; slug: string; name: string }[]
	>`SELECT id, slug, name FROM crags ORDER BY name`;
	const cragSlug = url.searchParams.get('crag');
	const crag = crags.find((c) => c.slug === cragSlug) ?? null;
	const [queue, reports] = await Promise.all([
		workQueue(sql, { cragId: crag?.id }),
		openReports(sql)
	]);
	return {
		crags: crags.map(({ slug, name }) => ({ slug, name })),
		crag: crag ? { slug: crag.slug, name: crag.name } : null,
		queue,
		reports: crag ? reports.filter((r) => r.cragSlug === crag.slug) : reports
	};
};
