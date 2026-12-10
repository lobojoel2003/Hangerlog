import type {
	Environment,
	Issue,
	Method,
	ReportStatus,
	RouteType,
	Severity,
	SteelGrade
} from '#lib/domain.ts';
import { slugify, uniqueSlug } from '#lib/slug.ts';
import type { Sql } from './db';

export interface NewReport {
	boltId: string;
	clientId: string | null;
	reporterId: string | null;
	reporterName: string | null;
	issue: Issue;
	severity: Severity;
	note: string | null;
	photoId: string | null;
	observedOn: string | null;
}

/** Idempotent on clientId: an offline client retrying the same report gets the original back. */
export async function createReport(
	sql: Sql,
	r: NewReport
): Promise<{ id: string; duplicate: boolean }> {
	if (r.clientId) {
		const [existing] = await sql`SELECT id FROM bolt_reports WHERE client_id = ${r.clientId}`;
		if (existing) return { id: existing.id, duplicate: true };
	}
	const inspection = r.issue === 'ok';
	const [row] = await sql`
		INSERT INTO bolt_reports (
			bolt_id, client_id, reporter_id, reporter_name, issue, severity, note, photo_id,
			observed_on, status, resolved_at, resolution_note
		) VALUES (
			${r.boltId}, ${r.clientId}, ${r.reporterId}, ${r.reporterName}, ${r.issue},
			${inspection ? 0 : r.severity}, ${r.note}, ${r.photoId},
			${r.observedOn ?? sql`CURRENT_DATE`},
			${inspection ? 'resolved' : 'open'},
			${inspection ? sql`now()` : null},
			${inspection ? 'Inspection: no problems found' : null}
		)
		ON CONFLICT (client_id) DO NOTHING
		RETURNING id
	`;
	if (!row) {
		const [existing] = await sql`SELECT id FROM bolt_reports WHERE client_id = ${r.clientId}`;
		return { id: existing.id, duplicate: true };
	}
	return { id: row.id, duplicate: false };
}

export interface NewInstallation {
	boltId: string;
	installedOn: string;
	installedBy: string | null;
	crew: string | null;
	brand: string | null;
	model: string | null;
	steelGrade: SteelGrade;
	method: Method;
	diameterMm: number | null;
	lengthMm: number | null;
	isOriginal: boolean;
	removedHardware: string | null;
	fundingSource: string | null;
	volunteerHours: number | null;
	costCents: number | null;
	notes: string | null;
	photoId: string | null;
}

/** Logs new hardware and closes the open reports it fixes. */
export async function logInstallation(sql: Sql, i: NewInstallation) {
	return sql.begin(async (tx) => {
		const [row] = await tx`
			INSERT INTO installations (
				bolt_id, installed_on, installed_by, crew, brand, model, steel_grade, method,
				diameter_mm, length_mm, is_original, removed_hardware, funding_source,
				volunteer_hours, cost_cents, notes, photo_id
			) VALUES (
				${i.boltId}, ${i.installedOn}, ${i.installedBy}, ${i.crew}, ${i.brand}, ${i.model},
				${i.steelGrade}, ${i.method}, ${i.diameterMm}, ${i.lengthMm}, ${i.isOriginal},
				${i.removedHardware}, ${i.fundingSource}, ${i.volunteerHours}, ${i.costCents},
				${i.notes}, ${i.photoId}
			)
			RETURNING id
		`;
		let resolved = 0;
		if (!i.isOriginal) {
			const res = await tx`
				UPDATE bolt_reports
				SET status = 'resolved', resolved_at = now(), resolved_by = ${i.installedBy},
					installation_id = ${row.id},
					resolution_note = 'Hardware replaced ' || ${i.installedOn}
				WHERE bolt_id = ${i.boltId} AND status IN ('open', 'acknowledged')
					AND observed_on <= ${i.installedOn}::date
			`;
			resolved = res.count;
		}
		return { id: row.id as string, resolved };
	});
}

export async function setReportStatus(
	sql: Sql,
	reportId: string,
	status: ReportStatus,
	userId: string,
	note: string | null
) {
	const closing = status === 'resolved' || status === 'dismissed';
	const res = await sql`
		UPDATE bolt_reports SET
			status = ${status},
			resolved_at = ${closing ? sql`now()` : null},
			resolved_by = ${closing ? userId : null},
			resolution_note = ${note}
		WHERE id = ${reportId}
	`;
	return res.count > 0;
}

/** Saves bolt positions traced on the photo topo (normalised 0..1 coordinates). */
export async function saveTopoPositions(
	sql: Sql,
	routeId: string,
	positions: { id: string; x: number | null; y: number | null }[]
) {
	await sql.begin(async (tx) => {
		for (const p of positions) {
			await tx`
				UPDATE bolts SET topo_x = ${p.x}, topo_y = ${p.y}
				WHERE id = ${p.id} AND route_id = ${routeId}
			`;
		}
	});
}

/**
 * Resizes the bolt line to `boltCount` lead bolts plus an anchor, keeping the history of
 * existing bolts. Removing a bolt that has history is refused.
 */
export async function setBoltCount(sql: Sql, routeId: string, boltCount: number, hasAnchor = true) {
	return sql.begin(async (tx) => {
		const bolts = await tx<{ id: string; position: number; kind: string; history: number }[]>`
			SELECT b.id, b.position, b.kind,
				(SELECT count(*) FROM bolt_reports WHERE bolt_id = b.id)::int
				+ (SELECT count(*) FROM installations WHERE bolt_id = b.id)::int AS history
			FROM bolts b WHERE b.route_id = ${routeId} ORDER BY b.position
		`;
		const lead = bolts.filter((b) => b.kind === 'bolt');
		const anchor = bolts.find((b) => b.kind === 'anchor');

		const removing = lead.slice(boltCount);
		if (!hasAnchor && anchor) removing.push(anchor);
		const blocked = removing.filter((b) => b.history > 0);
		if (blocked.length) {
			throw new Error(
				`Cannot remove ${blocked.length} bolt(s) that have reports or installations on record`
			);
		}
		if (removing.length) await tx`DELETE FROM bolts WHERE id IN ${tx(removing.map((b) => b.id))}`;

		// Move everything out of the way, then renumber 1..n with the anchor last.
		await tx`UPDATE bolts SET position = position + 10000 WHERE route_id = ${routeId}`;
		const keep = lead.slice(0, boltCount);
		for (let i = 0; i < keep.length; i++) {
			await tx`UPDATE bolts SET position = ${i + 1} WHERE id = ${keep[i].id}`;
		}
		for (let i = keep.length; i < boltCount; i++) {
			await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${routeId}, ${i + 1}, 'bolt')`;
		}
		if (hasAnchor) {
			if (anchor) await tx`UPDATE bolts SET position = ${boltCount + 1} WHERE id = ${anchor.id}`;
			else
				await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${routeId}, ${boltCount + 1}, 'anchor')`;
		}
	});
}

export async function setTopoPhoto(sql: Sql, routeId: string, photoId: string) {
	await sql`UPDATE routes SET topo_photo_id = ${photoId}, updated_at = now() WHERE id = ${routeId}`;
}

export interface CragInput {
	name: string;
	region: string | null;
	description: string | null;
	environment: Environment;
	defaultBoltedYear: number | null;
	lng: number | null;
	lat: number | null;
	organizationId: string | null;
}

function point(sql: Sql, lng: number | null, lat: number | null) {
	return lng === null || lat === null
		? null
		: sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
}

export async function createCrag(sql: Sql, c: CragInput): Promise<string> {
	const taken = new Set((await sql`SELECT slug FROM crags`).map((r) => r.slug as string));
	const slug = uniqueSlug(slugify(c.name), taken);
	await sql`
		INSERT INTO crags (slug, name, region, description, environment, default_bolted_year, location, organization_id)
		VALUES (${slug}, ${c.name}, ${c.region}, ${c.description}, ${c.environment},
			${c.defaultBoltedYear}, ${point(sql, c.lng, c.lat)}, ${c.organizationId})
	`;
	return slug;
}

export async function updateCrag(sql: Sql, id: string, c: CragInput) {
	await sql`
		UPDATE crags SET name = ${c.name}, region = ${c.region}, description = ${c.description},
			environment = ${c.environment}, default_bolted_year = ${c.defaultBoltedYear},
			location = ${point(sql, c.lng, c.lat)}, organization_id = ${c.organizationId},
			updated_at = now()
		WHERE id = ${id}
	`;
}

export interface RouteInput {
	name: string;
	grade: string | null;
	sector: string | null;
	routeType: RouteType;
	lengthM: number | null;
	traffic: number;
	boltedYear: number | null;
	firstAscent: string | null;
	description: string | null;
	lng: number | null;
	lat: number | null;
}

export async function createRoute(
	sql: Sql,
	cragId: string,
	r: RouteInput,
	boltCount: number
): Promise<string> {
	return sql.begin(async (tx) => {
		const taken = new Set(
			(await tx`SELECT slug FROM routes WHERE crag_id = ${cragId}`).map((x) => x.slug as string)
		);
		const slug = uniqueSlug(slugify(r.name), taken);
		const [{ max }] =
			await tx`SELECT COALESCE(max(sort_order), -1) AS max FROM routes WHERE crag_id = ${cragId}`;
		const [route] = await tx`
			INSERT INTO routes (crag_id, slug, name, grade, sector, route_type, length_m, traffic,
				bolted_year, first_ascent, description, location, sort_order)
			VALUES (${cragId}, ${slug}, ${r.name}, ${r.grade}, ${r.sector}, ${r.routeType}, ${r.lengthM},
				${r.traffic}, ${r.boltedYear}, ${r.firstAscent}, ${r.description},
				${point(tx as unknown as Sql, r.lng, r.lat)}, ${Number(max) + 1})
			RETURNING id
		`;
		for (let i = 1; i <= boltCount; i++) {
			await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${route.id}, ${i}, 'bolt')`;
		}
		await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${route.id}, ${boltCount + 1}, 'anchor')`;
		return slug;
	});
}

export async function updateRoute(sql: Sql, routeId: string, r: RouteInput) {
	await sql`
		UPDATE routes SET name = ${r.name}, grade = ${r.grade}, sector = ${r.sector},
			route_type = ${r.routeType}, length_m = ${r.lengthM}, traffic = ${r.traffic},
			bolted_year = ${r.boltedYear}, first_ascent = ${r.firstAscent},
			description = ${r.description}, location = ${point(sql, r.lng, r.lat)}, updated_at = now()
		WHERE id = ${routeId}
	`;
}
