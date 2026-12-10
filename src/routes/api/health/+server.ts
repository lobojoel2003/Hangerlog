import { json } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { APP_VERSION, BUILD_DATE, BUILD_NUMBER, GIT_SHA } from '#lib/version.ts';
import type { RequestHandler } from './$types';

/** Liveness + readiness probe used by Docker, uptime monitors and the release smoke test. */
export const GET: RequestHandler = async () => {
	let database = 'ok';
	try {
		await db()`SELECT 1`;
	} catch {
		database = 'unavailable';
	}
	return json(
		{
			status: database === 'ok' ? 'ok' : 'degraded',
			version: APP_VERSION,
			build: BUILD_NUMBER,
			commit: GIT_SHA,
			builtAt: BUILD_DATE,
			database
		},
		{ status: database === 'ok' ? 200 : 503, headers: { 'cache-control': 'no-store' } }
	);
};
