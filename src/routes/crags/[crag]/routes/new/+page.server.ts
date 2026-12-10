import { error, fail, redirect } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { parseRoute } from '#lib/server/crag-form.ts';
import { FormError, num } from '#lib/server/form.ts';
import { assertAction, requireAction } from '#lib/server/guards.ts';
import { createRoute } from '#lib/server/mutations.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'manage-crags');
	const [crag] = await db()`SELECT slug, name FROM crags WHERE slug = ${event.params.crag}`;
	if (!crag) error(404, 'Crag not found');
	return { crag: { slug: crag.slug as string, name: crag.name as string } };
};

export const actions: Actions = {
	default: async (event) => {
		assertAction(event, 'manage-crags');
		const [crag] = await db()`SELECT id, slug FROM crags WHERE slug = ${event.params.crag}`;
		if (!crag) error(404, 'Crag not found');
		const form = await event.request.formData();
		let slug: string;
		try {
			const bolts = num(form, 'bolts', { min: 0, max: 80, int: true }) ?? 0;
			slug = await createRoute(db(), crag.id, parseRoute(form), bolts);
		} catch (err) {
			if (err instanceof FormError) return fail(400, { error: err.message });
			throw err;
		}
		redirect(303, `/crags/${crag.slug}/routes/${slug}/edit`);
	}
};
