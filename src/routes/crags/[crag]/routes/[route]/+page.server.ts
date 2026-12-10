import { error, fail } from '@sveltejs/kit';
import { METHODS, REPORT_STATUSES, STEEL_GRADES } from '#lib/domain.ts';
import { db } from '#lib/server/db.ts';
import { FormError, bool, cents, date, file, num, oneOf, str, uuid } from '#lib/server/form.ts';
import { assertAction } from '#lib/server/guards.ts';
import { logInstallation, setReportStatus } from '#lib/server/mutations.ts';
import { fundingSources, getRoute } from '#lib/server/queries.ts';
import { PhotoError, savePhoto } from '#lib/server/storage.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const sql = db();
	const [detail, funding] = await Promise.all([
		getRoute(sql, params.crag, params.route),
		fundingSources(sql)
	]);
	if (!detail) error(404, 'Route not found');
	return { ...detail, fundingSources: funding };
};

async function boltBelongsToRoute(boltId: string, cragSlug: string, routeSlug: string) {
	const [row] = await db()`
		SELECT 1 FROM bolts b JOIN routes r ON r.id = b.route_id JOIN crags c ON c.id = r.crag_id
		WHERE b.id = ${boltId} AND r.slug = ${routeSlug} AND c.slug = ${cragSlug}
	`;
	return Boolean(row);
}

export const actions: Actions = {
	install: async (event) => {
		const user = assertAction(event, 'log-installation');
		const form = await event.request.formData();
		try {
			const boltId = uuid(form, 'boltId');
			if (!boltId || !(await boltBelongsToRoute(boltId, event.params.crag, event.params.route))) {
				return fail(400, { install: { error: 'Unknown bolt' } });
			}
			const installedOn = date(form, 'installedOn');
			if (!installedOn) throw new FormError('Date installed is required', 'installedOn');
			if (installedOn > new Date().toISOString().slice(0, 10)) {
				throw new FormError('Date installed cannot be in the future', 'installedOn');
			}
			const photo = file(form, 'photo');
			const sql = db();
			const photoId = photo
				? await savePhoto(sql, photo, user.id, {
						width: num(form, 'photoWidth'),
						height: num(form, 'photoHeight')
					})
				: null;
			const result = await logInstallation(sql, {
				boltId,
				installedOn,
				installedBy: user.id,
				crew: str(form, 'crew', 300),
				brand: str(form, 'brand', 80),
				model: str(form, 'model', 120),
				steelGrade: oneOf(form, 'steelGrade', STEEL_GRADES, 'unknown'),
				method: oneOf(form, 'method', METHODS, 'unknown'),
				diameterMm: num(form, 'diameterMm', { min: 6, max: 20 }),
				lengthMm: num(form, 'lengthMm', { min: 30, max: 300 }),
				isOriginal: bool(form, 'isOriginal'),
				removedHardware: str(form, 'removedHardware', 300),
				fundingSource: str(form, 'fundingSource', 120),
				volunteerHours: num(form, 'volunteerHours', { min: 0, max: 1000 }),
				costCents: cents(form, 'cost'),
				notes: str(form, 'notes', 2000),
				photoId
			});
			return { install: { ok: true, resolved: result.resolved, boltId } };
		} catch (err) {
			if (err instanceof FormError || err instanceof PhotoError) {
				return fail(400, { install: { error: err.message } });
			}
			throw err;
		}
	},

	triage: async (event) => {
		const user = assertAction(event, 'triage');
		const form = await event.request.formData();
		try {
			const reportId = uuid(form, 'reportId');
			const status = oneOf(form, 'status', REPORT_STATUSES);
			if (!reportId) return fail(400, { triage: { error: 'Unknown report' } });
			const [owned] = await db()`
				SELECT 1 FROM bolt_reports br JOIN bolts b ON b.id = br.bolt_id
				JOIN routes r ON r.id = b.route_id JOIN crags c ON c.id = r.crag_id
				WHERE br.id = ${reportId} AND r.slug = ${event.params.route} AND c.slug = ${event.params.crag}
			`;
			if (!owned) return fail(404, { triage: { error: 'Report not found' } });
			await setReportStatus(db(), reportId, status, user.id, str(form, 'note', 500));
			return { triage: { ok: true } };
		} catch (err) {
			if (err instanceof FormError) return fail(400, { triage: { error: err.message } });
			throw err;
		}
	}
};
