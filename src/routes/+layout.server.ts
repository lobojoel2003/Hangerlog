import { building } from '$app/environment';
import { env } from '$env/dynamic/private';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user
			? { id: locals.user.id, displayName: locals.user.displayName, role: locals.user.role }
			: null,
		guestReports: building ? true : env.ALLOW_GUEST_REPORTS !== 'false'
	};
};
