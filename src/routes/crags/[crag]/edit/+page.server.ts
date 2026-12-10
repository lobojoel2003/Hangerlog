import { error, fail, redirect } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { parseCrag } from '#lib/server/crag-form.ts';
import { FormError } from '#lib/server/form.ts';
import { assertAction, requireAction } from '#lib/server/guards.ts';
import { updateCrag } from '#lib/server/mutations.ts';
import { listOrganizations } from '#lib/server/queries.ts';
import type { Actions, PageServerLoad } from './$types';

async function findCrag(slug: string) {
	const [c] = await db()`
		SELECT id, slug, name, region, description, environment, default_bolted_year, organization_id,
			ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat
		FROM crags WHERE slug = ${slug}
	`;
	return c;
}

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'manage-crags');
	const c = await findCrag(event.params.crag);
	if (!c) error(404, 'Crag not found');
	return {
		crag: {
			slug: c.slug as string,
			name: c.name as string,
			region: c.region as string | null,
			description: c.description as string | null,
			environment: c.environment,
			defaultBoltedYear: c.default_bolted_year as number | null,
			organizationId: c.organization_id as string | null,
			lat: c.lat as number | null,
			lng: c.lng as number | null
		},
		organizations: await listOrganizations(db())
	};
};

export const actions: Actions = {
	default: async (event) => {
		assertAction(event, 'manage-crags');
		const c = await findCrag(event.params.crag);
		if (!c) error(404, 'Crag not found');
		const form = await event.request.formData();
		try {
			await updateCrag(db(), c.id, parseCrag(form));
		} catch (err) {
			if (err instanceof FormError) return fail(400, { error: err.message });
			throw err;
		}
		redirect(303, `/crags/${c.slug}`);
	}
};
