import { db } from './db';
import type { GrantFilter } from './grant';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function parseGrantFilter(
	url: URL
): Promise<GrantFilter & { cragSlug: string | null }> {
	const date = (k: string) => {
		const v = url.searchParams.get(k);
		return v && DATE_RE.test(v) ? v : null;
	};
	const year = new Date().getFullYear();
	const hasAny = url.searchParams.has('from') || url.searchParams.has('to');
	const cragSlug = url.searchParams.get('crag') || null;
	let cragId: string | null = null;
	if (cragSlug) {
		const [c] = await db()`SELECT id FROM crags WHERE slug = ${cragSlug}`;
		cragId = c?.id ?? null;
	}
	return {
		from: hasAny ? date('from') : `${year - 1}-01-01`,
		to: hasAny ? date('to') : `${year}-12-31`,
		cragId,
		cragSlug,
		fundingSource: url.searchParams.get('funding') || null
	};
}
