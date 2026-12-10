import type { InstallationRow } from '#lib/grant-report.ts';
import type { Sql } from './db';

export interface GrantFilter {
	from: string | null;
	to: string | null;
	cragId: string | null;
	fundingSource: string | null;
}

export async function loadInstallationRows(sql: Sql, f: GrantFilter): Promise<InstallationRow[]> {
	const rows = await sql`
		SELECT i.id, to_char(i.installed_on, 'YYYY-MM-DD') AS installed_on, b.kind, b.position,
			r.id AS route_id, r.name AS route_name, r.grade, c.id AS crag_id, c.name AS crag_name,
			i.brand, i.model, i.steel_grade, i.method, i.diameter_mm, i.removed_hardware,
			i.funding_source, i.volunteer_hours, i.cost_cents, i.crew, u.display_name,
			(SELECT count(*) FROM bolt_reports br WHERE br.installation_id = i.id)::int AS resolved_reports
		FROM installations i
		JOIN bolts b ON b.id = i.bolt_id
		JOIN routes r ON r.id = b.route_id
		JOIN crags c ON c.id = r.crag_id
		LEFT JOIN users u ON u.id = i.installed_by
		WHERE NOT i.is_original
			${f.from ? sql`AND i.installed_on >= ${f.from}::date` : sql``}
			${f.to ? sql`AND i.installed_on <= ${f.to}::date` : sql``}
			${f.cragId ? sql`AND c.id = ${f.cragId}` : sql``}
			${f.fundingSource ? sql`AND i.funding_source = ${f.fundingSource}` : sql``}
		ORDER BY i.installed_on, c.name, r.sort_order, b.position
	`;
	return rows.map((r) => ({
		id: r.id,
		installedOn: r.installed_on,
		boltKind: r.kind,
		boltPosition: r.position,
		routeId: r.route_id,
		routeName: r.route_name,
		routeGrade: r.grade,
		cragId: r.crag_id,
		cragName: r.crag_name,
		brand: r.brand,
		model: r.model,
		steelGrade: r.steel_grade,
		method: r.method,
		diameterMm: r.diameter_mm === null ? null : Number(r.diameter_mm),
		removedHardware: r.removed_hardware,
		fundingSource: r.funding_source,
		volunteerHours: r.volunteer_hours === null ? null : Number(r.volunteer_hours),
		costCents: r.cost_cents,
		crew: r.crew,
		installedByName: r.display_name,
		resolvedReports: r.resolved_reports
	}));
}
