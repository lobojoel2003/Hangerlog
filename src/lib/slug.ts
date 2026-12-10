/** URL-safe slug: lowercase ASCII, words joined with dashes. */
export function slugify(input: string, maxLength = 60): string {
	const slug = input
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, maxLength)
		.replace(/-+$/g, '');
	return slug || 'untitled';
}

/** Slugs that collide with fixed URLs such as /crags/new or /crags/x/routes/new. */
export const RESERVED_SLUGS = new Set(['new', 'edit', 'import', 'offline']);

/** Returns `base`, or `base-2`, `base-3`… if taken or reserved. */
export function uniqueSlug(base: string, taken: Set<string>): string {
	const free = (s: string) => !taken.has(s) && !RESERVED_SLUGS.has(s);
	if (free(base)) return base;
	for (let i = 2; ; i++) {
		const candidate = `${base}-${i}`;
		if (free(candidate)) return candidate;
	}
}
