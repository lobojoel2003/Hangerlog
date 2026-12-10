import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { can, type Action } from '#lib/domain.ts';
import type { SessionUser } from './auth';

/** Ensures a signed-in user allowed to perform `action`; redirects guests to sign in. */
export function requireAction(
	event: Pick<RequestEvent, 'locals' | 'url'>,
	action: Action
): SessionUser {
	const user = event.locals.user;
	if (!user)
		redirect(303, `/login?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	if (!can(user.role, action)) error(403, 'Your role does not allow this');
	return user;
}

/** For form actions and APIs: same check but returns a 401/403 instead of redirecting. */
export function assertAction(event: Pick<RequestEvent, 'locals'>, action: Action): SessionUser {
	const user = event.locals.user;
	if (!user) error(401, 'Please sign in first');
	if (!can(user.role, action)) error(403, 'Your role does not allow this');
	return user;
}
