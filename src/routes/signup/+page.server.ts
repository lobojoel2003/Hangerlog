import { fail, redirect } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { createSession } from '#lib/server/auth.ts';
import { hashPassword, PASSWORD_MIN_LENGTH } from '#lib/server/password.ts';
import { rateLimit } from '#lib/server/ratelimit.ts';
import { safeNext } from '#lib/server/redirect.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('next')));
	const [{ count }] = await db()`SELECT count(*)::int AS count FROM users`;
	return { firstUser: count === 0, minLength: PASSWORD_MIN_LENGTH };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '')
			.trim()
			.toLowerCase();
		const name = String(form.get('name') ?? '').trim();
		const password = String(form.get('password') ?? '');
		if (!rateLimit(`signup:${getClientAddress()}`, 10, 60 * 60 * 1000)) {
			return fail(429, {
				email,
				name,
				error: 'Too many sign-ups from this network. Try again later.'
			});
		}
		if (!EMAIL_RE.test(email) || email.length > 200)
			return fail(400, { email, name, error: 'Enter a valid email.' });
		if (name.length < 2 || name.length > 60)
			return fail(400, { email, name, error: 'Enter a display name (2-60 characters).' });
		if (password.length < PASSWORD_MIN_LENGTH) {
			return fail(400, {
				email,
				name,
				error: `Use at least ${PASSWORD_MIN_LENGTH} characters for the password.`
			});
		}
		const sql = db();
		const hash = await hashPassword(password);
		// The first account on a fresh install becomes the admin.
		const [user] = await sql`
			INSERT INTO users (email, display_name, password_hash, role)
			SELECT ${email}, ${name}, ${hash},
				CASE WHEN NOT EXISTS (SELECT 1 FROM users) THEN 'admin' ELSE 'climber' END
			WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = ${email})
			RETURNING id
		`;
		if (!user)
			return fail(400, { email, name, error: 'An account with that email already exists.' });
		await createSession(user.id, cookies);
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
