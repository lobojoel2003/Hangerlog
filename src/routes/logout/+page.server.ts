import { redirect } from '@sveltejs/kit';
import { invalidateSession, SESSION_COOKIE } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: async ({ cookies }) => {
		await invalidateSession(cookies.get(SESSION_COOKIE), cookies);
		redirect(303, '/');
	}
};
