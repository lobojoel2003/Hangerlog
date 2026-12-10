import { fail } from '@sveltejs/kit';
import { ROLES } from '#lib/domain.ts';
import { db } from '#lib/server/db.ts';
import { FormError, oneOf, uuid } from '#lib/server/form.ts';
import { assertAction, requireAction } from '#lib/server/guards.ts';
import { listUsers } from '#lib/server/queries.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireAction(event, 'manage-users');
	const users = await listUsers(db());
	return {
		users: users.map((u) => ({
			id: u.id,
			email: u.email,
			displayName: u.display_name,
			role: u.role,
			createdAt: new Date(u.created_at).toISOString()
		}))
	};
};

export const actions: Actions = {
	role: async (event) => {
		const me = assertAction(event, 'manage-users');
		const form = await event.request.formData();
		try {
			const id = uuid(form, 'userId');
			const role = oneOf(form, 'role', ROLES);
			if (!id) throw new FormError('Unknown user');
			if (id === me.id && role !== 'admin')
				throw new FormError('You cannot remove your own admin role');
			await db()`UPDATE users SET role = ${role} WHERE id = ${id}`;
			return { ok: true };
		} catch (err) {
			if (err instanceof FormError) return fail(400, { error: err.message });
			throw err;
		}
	}
};
