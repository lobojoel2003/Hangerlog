import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { parseCrag } from '$lib/server/crag-form';
import { FormError } from '$lib/server/form';
import { assertAction, requireAction } from '$lib/server/guards';
import { createCrag } from '$lib/server/mutations';
import { listOrganizations } from '$lib/server/queries';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'manage-crags');
	return { organizations: await listOrganizations(db()) };
};

export const actions: Actions = {
	default: async (event) => {
		assertAction(event, 'manage-crags');
		const form = await event.request.formData();
		let slug: string;
		try {
			slug = await createCrag(db(), parseCrag(form));
		} catch (err) {
			if (err instanceof FormError) return fail(400, { error: err.message });
			throw err;
		}
		redirect(303, `/crags/${slug}`);
	}
};
