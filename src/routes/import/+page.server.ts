import { fail, redirect } from '@sveltejs/kit';
import { OPENBETA_API_URL } from '$app/env/private';
import { ENVIRONMENTS } from '#lib/domain.ts';
import { areaFromJson, fetchArea, parseAreaId, planImport, type OBArea } from '#lib/openbeta.ts';
import { db } from '#lib/server/db.ts';
import { FormError, bool, file, num, oneOf, uuid } from '#lib/server/form.ts';
import { assertAction, requireAction } from '#lib/server/guards.ts';
import { applyImport } from '#lib/server/importer.ts';
import { listOrganizations } from '#lib/server/queries.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'manage-crags');
	return { organizations: await listOrganizations(db()) };
};

async function readArea(form: FormData): Promise<OBArea> {
	const upload = file(form, 'json');
	if (upload) {
		if (upload.size > 20 * 1024 * 1024) throw new FormError('JSON file is too large');
		try {
			return areaFromJson(JSON.parse(await upload.text()));
		} catch (err) {
			throw new FormError(err instanceof Error ? err.message : 'Could not read the JSON file');
		}
	}
	const raw = String(form.get('area') ?? '');
	const id = parseAreaId(raw);
	if (!id)
		throw new FormError('Paste an OpenBeta area URL or UUID, or upload a saved JSON response');
	try {
		return await fetchArea(id, { endpoint: OPENBETA_API_URL });
	} catch (err) {
		throw new FormError(
			`Could not reach OpenBeta: ${err instanceof Error ? err.message : 'unknown error'}. You can upload a saved JSON response instead.`
		);
	}
}

export const actions: Actions = {
	preview: async (event) => {
		assertAction(event, 'manage-crags');
		const form = await event.request.formData();
		try {
			const plan = planImport(await readArea(form), {
				includeTradWithBolts: bool(form, 'includeTrad')
			});
			return {
				preview: {
					crag: plan.crag,
					routes: plan.routes.map((r) => ({
						name: r.name,
						grade: r.grade,
						sector: r.sector,
						type: r.routeType,
						bolts: r.boltCount
					})),
					skipped: plan.skipped.length
				},
				area: String(form.get('area') ?? '')
			};
		} catch (err) {
			if (err instanceof FormError)
				return fail(400, { error: err.message, area: String(form.get('area') ?? '') });
			throw err;
		}
	},
	import: async (event) => {
		assertAction(event, 'manage-crags');
		const form = await event.request.formData();
		let slug: string;
		try {
			const plan = planImport(await readArea(form), {
				includeTradWithBolts: bool(form, 'includeTrad')
			});
			const result = await applyImport(db(), plan, {
				organizationId: uuid(form, 'organizationId'),
				environment: oneOf(form, 'environment', ENVIRONMENTS, 'inland'),
				defaultBoltedYear: num(form, 'defaultBoltedYear', { min: 1950, max: 2100, int: true })
			});
			slug = result.cragSlug;
		} catch (err) {
			if (err instanceof FormError)
				return fail(400, { error: err.message, area: String(form.get('area') ?? '') });
			throw err;
		}
		redirect(303, `/crags/${slug}`);
	}
};
