import { error, fail } from '@sveltejs/kit';
import { can } from '#lib/domain.ts';
import { db } from '#lib/server/db.ts';
import { parseRoute } from '#lib/server/crag-form.ts';
import { FormError, bool, file, isUuid, num } from '#lib/server/form.ts';
import { assertAction, requireAction } from '#lib/server/guards.ts';
import {
	saveTopoPositions,
	setBoltCount,
	setTopoPhoto,
	updateRoute
} from '#lib/server/mutations.ts';
import { getRoute } from '#lib/server/queries.ts';
import { PhotoError, savePhoto } from '#lib/server/storage.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireAction(event, 'edit-topo');
	const detail = await getRoute(db(), event.params.crag, event.params.route);
	if (!detail) error(404, 'Route not found');
	return { ...detail, canEditDetails: can(user.role, 'manage-crags') };
};

async function routeId(cragSlug: string, routeSlug: string): Promise<string> {
	const [r] = await db()`
		SELECT r.id FROM routes r JOIN crags c ON c.id = r.crag_id
		WHERE c.slug = ${cragSlug} AND r.slug = ${routeSlug}
	`;
	if (!r) error(404, 'Route not found');
	return r.id;
}

export const actions: Actions = {
	photo: async (event) => {
		const user = assertAction(event, 'edit-topo');
		const id = await routeId(event.params.crag, event.params.route);
		const form = await event.request.formData();
		const photo = file(form, 'photo');
		if (!photo) return fail(400, { error: 'Choose a photo of the wall' });
		try {
			const sql = db();
			const photoId = await savePhoto(sql, photo, user.id, {
				width: num(form, 'photoWidth'),
				height: num(form, 'photoHeight')
			});
			await setTopoPhoto(sql, id, photoId);
		} catch (err) {
			if (err instanceof PhotoError || err instanceof FormError)
				return fail(400, { error: err.message });
			throw err;
		}
		return { saved: 'Topo photo uploaded. Now drag each bolt to where it is on the wall.' };
	},

	positions: async (event) => {
		assertAction(event, 'edit-topo');
		const id = await routeId(event.params.crag, event.params.route);
		const form = await event.request.formData();
		let positions: { id: string; x: number | null; y: number | null }[];
		try {
			const parsed = JSON.parse(String(form.get('positions') ?? '[]'));
			if (!Array.isArray(parsed)) throw new Error();
			positions = parsed.map((p) => {
				const ok = (v: unknown) => v === null || (typeof v === 'number' && v >= 0 && v <= 1);
				if (typeof p?.id !== 'string' || !isUuid(p.id) || !ok(p.x) || !ok(p.y)) throw new Error();
				return { id: p.id, x: p.x, y: p.y };
			});
		} catch {
			return fail(400, { error: 'Bolt positions were not valid' });
		}
		await saveTopoPositions(db(), id, positions);
		return { saved: 'Bolt positions saved.' };
	},

	bolts: async (event) => {
		assertAction(event, 'edit-topo');
		const id = await routeId(event.params.crag, event.params.route);
		const form = await event.request.formData();
		try {
			const count = num(form, 'count', { min: 0, max: 80, int: true });
			if (count === null) throw new FormError('Enter the number of lead bolts');
			await setBoltCount(db(), id, count, bool(form, 'hasAnchor'));
		} catch (err) {
			if (err instanceof FormError || err instanceof Error)
				return fail(400, { error: err.message });
			throw err;
		}
		return { saved: 'Bolt line updated.' };
	},

	details: async (event) => {
		assertAction(event, 'manage-crags');
		const id = await routeId(event.params.crag, event.params.route);
		const form = await event.request.formData();
		try {
			await updateRoute(db(), id, parseRoute(form));
		} catch (err) {
			if (err instanceof FormError) return fail(400, { error: err.message });
			throw err;
		}
		return { saved: 'Route details saved.' };
	}
};
