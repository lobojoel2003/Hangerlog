import { fail, redirect } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { createSession } from '#lib/server/auth.ts';
import { verifyPassword } from '#lib/server/password.ts';
import { rateLimit } from '#lib/server/ratelimit.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('next')));
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(form.get('password') ?? '');
		if (!rateLimit(`login:${getClientAddress()}`, 20, 15 * 60 * 1000)) {
			return fail(429, { email, error: 'Too many attempts. Wait a few minutes and try again.' });
		}
		const [user] = await db()`SELECT id, password_hash FROM users WHERE lower(email) = ${email}`;
		const ok = user ? await verifyPassword(password, user.password_hash) : false;
		if (!user || !ok) return fail(400, { email, error: 'Email or password is not right.' });
		await createSession(user.id, cookies);
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
