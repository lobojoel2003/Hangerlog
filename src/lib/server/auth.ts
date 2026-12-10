import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { Role } from '$lib/domain';
import { db } from './db';

export const SESSION_COOKIE = 'hl_session';
const SESSION_DAYS = 30;
const RENEW_AFTER_DAYS = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SessionUser {
	id: string;
	email: string;
	displayName: string;
	role: Role;
}

function hashToken(token: string) {
	return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: string, cookies: Cookies) {
	const token = randomBytes(32).toString('base64url');
	const expires = new Date(Date.now() + SESSION_DAYS * DAY_MS);
	await db()`INSERT INTO sessions (id, user_id, expires_at) VALUES (${hashToken(token)}, ${userId}, ${expires})`;
	setCookie(cookies, token, expires);
}

function setCookie(cookies: Cookies, token: string, expires: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires
	});
}

export async function validateSession(
	token: string,
	cookies: Cookies
): Promise<SessionUser | null> {
	const id = hashToken(token);
	const [row] = await db()`
		SELECT s.expires_at, u.id, u.email, u.display_name, u.role
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.id = ${id}
	`;
	if (!row) return null;
	const expiresAt = new Date(row.expires_at);
	if (expiresAt.getTime() < Date.now()) {
		await db()`DELETE FROM sessions WHERE id = ${id}`;
		return null;
	}
	if (expiresAt.getTime() - Date.now() < (SESSION_DAYS - RENEW_AFTER_DAYS) * DAY_MS) {
		const renewed = new Date(Date.now() + SESSION_DAYS * DAY_MS);
		await db()`UPDATE sessions SET expires_at = ${renewed} WHERE id = ${id}`;
		setCookie(cookies, token, renewed);
	}
	return { id: row.id, email: row.email, displayName: row.display_name, role: row.role };
}

export async function invalidateSession(token: string | undefined, cookies: Cookies) {
	if (token) await db()`DELETE FROM sessions WHERE id = ${hashToken(token)}`;
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
