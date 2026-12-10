import { error, json } from '@sveltejs/kit';
import { ALLOW_GUEST_REPORTS } from '$app/env/private';
import { ISSUES, SEVERITIES, can, type Severity } from '#lib/domain.ts';
import { db } from '#lib/server/db.ts';
import { FormError, date, file, isUuid, num, oneOf, str, uuid } from '#lib/server/form.ts';
import { createReport } from '#lib/server/mutations.ts';
import { rateLimit } from '#lib/server/ratelimit.ts';
import { PhotoError, savePhoto } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

/**
 * File a condition report for one bolt. Multipart form with:
 *   issue, severity (0-4), note?, observedOn? (YYYY-MM-DD), reporterName? (guests),
 *   clientId? (uuid, makes retries idempotent), photo? (JPEG/PNG/WebP), photoWidth?, photoHeight?
 */
export const POST: RequestHandler = async ({ params, request, locals, getClientAddress }) => {
	if (!isUuid(params.id)) error(404, 'Bolt not found');
	const user = locals.user;
	if (!user && !ALLOW_GUEST_REPORTS) error(401, 'Please sign in to report');
	if (user && !can(user.role, 'report')) error(403, 'Your role does not allow reporting');

	const limiterKey = user ? `u:${user.id}` : `ip:${getClientAddress()}`;
	if (!rateLimit(limiterKey, user ? 120 : 20, 60 * 60 * 1000)) {
		error(429, 'Too many reports from this device, try again later');
	}

	const sql = db();
	const [bolt] = await sql`SELECT id FROM bolts WHERE id = ${params.id}`;
	if (!bolt) error(404, 'Bolt not found');

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		error(400, 'Expected multipart form data');
	}

	try {
		const issue = oneOf(form, 'issue', ISSUES);
		const severity = Number(form.get('severity') ?? 0) as Severity;
		if (!SEVERITIES.includes(severity)) throw new FormError('severity must be 0-4', 'severity');
		if (issue !== 'ok' && severity === 0)
			throw new FormError('Pick how serious the problem is', 'severity');
		const observedOn = date(form, 'observedOn');
		if (observedOn && observedOn > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) {
			throw new FormError('The date cannot be in the future', 'observedOn');
		}
		const reporterName = user ? null : str(form, 'reporterName', 80);
		const clientId = uuid(form, 'clientId');

		const photo = file(form, 'photo');
		const photoId = photo
			? await savePhoto(sql, photo, user?.id ?? null, {
					width: num(form, 'photoWidth'),
					height: num(form, 'photoHeight')
				})
			: null;

		const result = await createReport(sql, {
			boltId: params.id,
			clientId,
			reporterId: user?.id ?? null,
			reporterName,
			issue,
			severity,
			note: str(form, 'note', 2000),
			photoId,
			observedOn
		});
		return json(result, { status: result.duplicate ? 200 : 201 });
	} catch (err) {
		if (err instanceof FormError || err instanceof PhotoError) {
			return json({ message: err.message }, { status: 400 });
		}
		throw err;
	}
};
