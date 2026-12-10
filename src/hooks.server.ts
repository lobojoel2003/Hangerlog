import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE, validateSession } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = null;
	if (token) {
		try {
			event.locals.user = await validateSession(token, event.cookies);
		} catch (err) {
			console.error('session lookup failed', err);
		}
		if (!event.locals.user) event.cookies.delete(SESSION_COOKIE, { path: '/' });
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	response.headers.set('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
	return response;
};

// Runs for every error. Errors raised on purpose with `error(...)` (kind "app") and SvelteKit's own
// 404s and the like (kind "framework") keep their status and message; only unexpected exceptions
// are logged and replaced with a generic message so internals never leak to the browser.
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	console.error(`${event.request.method} ${event.url.pathname}`, error);
	return { message: 'Something went wrong on our side' };
};
