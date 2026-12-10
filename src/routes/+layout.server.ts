import { building } from '$app/env';
import { ALLOW_GUEST_REPORTS } from '$app/env/private';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user
			? { id: locals.user.id, displayName: locals.user.displayName, role: locals.user.role }
			: null,
		guestReports: building ? true : ALLOW_GUEST_REPORTS
	};
};
