import type {
	BoltKind,
	Environment,
	Issue,
	Method,
	ReportStatus,
	Role,
	RouteType,
	Severity,
	SteelGrade
} from '#lib/domain.ts';
import type { Band, CragHealth, RouteRisk } from '#lib/risk.ts';
import type { Sql } from './db';
import { cragHealthFor, groupBy, loadScoredBolts, routeRiskFor, type ScoredBolt } from './health';

export interface CragSummary {
	id: string;
	slug: string;
	name: string;
	region: string | null;
	environment: Environment;
	lng: number | null;
	lat: number | null;
	organization: string | null;
	routeCount: number;
	boltCount: number;
	health: CragHealth;
}

export interface RouteSummary {
	id: string;
	slug: string;
	name: string;
	grade: string | null;
	sector: string | null;
	routeType: RouteType;
	traffic: number;
	lengthM: number | null;
	lng: number | null;
	lat: number | null;
	boltCount: number;
	hasTopo: boolean;
	risk: RouteRisk;
	worstBolt: { position: number; kind: BoltKind; reasons: string[] } | null;
}

interface RawRoute {
	id: string;
	crag_id: string;
	slug: string;
	name: string;
	grade: string | null;
	sector: string | null;
	route_type: RouteType;
	traffic: number;
	length_m: string | null;
	lng: number | null;
	lat: number | null;
	has_topo: boolean;
	sort_order: number;
}

function toRouteSummary(r: RawRoute, bolts: ScoredBolt[] | undefined): RouteSummary {
	const risk = routeRiskFor(bolts, r.traffic);
	const worst = risk.worstBoltIndex !== null && bolts ? bolts[risk.worstBoltIndex] : null;
	return {
		id: r.id,
		slug: r.slug,
		name: r.name,
		grade: r.grade,
		sector: r.sector,
		routeType: r.route_type,
		traffic: r.traffic,
		lengthM: r.length_m === null ? null : Number(r.length_m),
		lng: r.lng,
		lat: r.lat,
		boltCount: bolts?.length ?? 0,
		hasTopo: r.has_topo,
		risk,
		worstBolt: worst
			? { position: worst.position, kind: worst.kind, reasons: worst.risk.reasons }
			: null
	};
}

const ROUTE_COLUMNS = (sql: Sql) => sql`
	r.id, r.crag_id, r.slug, r.name, r.grade, r.sector, r.route_type, r.traffic, r.length_m,
	ST_X(r.location::geometry) AS lng, ST_Y(r.location::geometry) AS lat,
	r.topo_photo_id IS NOT NULL AS has_topo, r.sort_order
`;

export async function listCrags(sql: Sql): Promise<CragSummary[]> {
	const [crags, routes, bolts] = await Promise.all([
		sql<
			{
				id: string;
				slug: string;
				name: string;
				region: string | null;
				environment: Environment;
				lng: number | null;
				lat: number | null;
				organization: string | null;
			}[]
		>`
			SELECT c.id, c.slug, c.name, c.region, c.environment,
				ST_X(c.location::geometry) AS lng, ST_Y(c.location::geometry) AS lat,
				o.name AS organization
			FROM crags c LEFT JOIN organizations o ON o.id = c.organization_id
			ORDER BY c.name
		`,
		sql<RawRoute[]>`SELECT ${ROUTE_COLUMNS(sql)} FROM routes r`,
		loadScoredBolts(sql, { all: true })
	]);
	const boltsByRoute = groupBy(bolts, (b) => b.routeId);
	const routesByCrag = groupBy(routes, (r) => r.crag_id);
	return crags.map((c) => {
		const cragRoutes = (routesByCrag.get(c.id) ?? []).map((r) => ({
			traffic: r.traffic,
			risk: routeRiskFor(boltsByRoute.get(r.id), r.traffic),
			bolts: boltsByRoute.get(r.id)?.length ?? 0
		}));
		return {
			...c,
			routeCount: cragRoutes.length,
			boltCount: cragRoutes.reduce((n, r) => n + r.bolts, 0),
			health: cragHealthFor(cragRoutes)
		};
	});
}

export interface CragDetail {
	id: string;
	slug: string;
	name: string;
	region: string | null;
	description: string | null;
	environment: Environment;
	defaultBoltedYear: number | null;
	lng: number | null;
	lat: number | null;
	openbetaUuid: string | null;
	organization: { name: string; website: string | null } | null;
	routes: RouteSummary[];
	health: CragHealth;
	stats: {
		bolts: number;
		anchors: number;
		replacedThisYear: number;
		lastReplacement: string | null;
	};
}

export async function getCrag(sql: Sql, slug: string): Promise<CragDetail | null> {
	const [crag] = await sql<
		{
			id: string;
			slug: string;
			name: string;
			region: string | null;
			description: string | null;
			environment: Environment;
			default_bolted_year: number | null;
			lng: number | null;
			lat: number | null;
			openbeta_uuid: string | null;
			org_name: string | null;
			org_website: string | null;
		}[]
	>`
		SELECT c.id, c.slug, c.name, c.region, c.description, c.environment, c.default_bolted_year,
			ST_X(c.location::geometry) AS lng, ST_Y(c.location::geometry) AS lat, c.openbeta_uuid,
			o.name AS org_name, o.website AS org_website
		FROM crags c LEFT JOIN organizations o ON o.id = c.organization_id
		WHERE c.slug = ${slug}
	`;
	if (!crag) return null;

	const [routes, bolts, [stats]] = await Promise.all([
		sql<RawRoute[]>`
			SELECT ${ROUTE_COLUMNS(sql)} FROM routes r WHERE r.crag_id = ${crag.id}
			ORDER BY r.sector NULLS FIRST, r.sort_order, r.name
		`,
		loadScoredBolts(sql, { cragId: crag.id }),
		sql<{ replaced_this_year: number; last_replacement: string | null }[]>`
			SELECT
				count(*) FILTER (WHERE i.installed_on >= date_trunc('year', now()) AND NOT i.is_original)::int
					AS replaced_this_year,
				to_char(max(i.installed_on) FILTER (WHERE NOT i.is_original), 'YYYY-MM-DD') AS last_replacement
			FROM installations i
			JOIN bolts b ON b.id = i.bolt_id
			JOIN routes r ON r.id = b.route_id
			WHERE r.crag_id = ${crag.id}
		`
	]);
	const boltsByRoute = groupBy(bolts, (b) => b.routeId);
	const summaries = routes.map((r) => toRouteSummary(r, boltsByRoute.get(r.id)));
	return {
		id: crag.id,
		slug: crag.slug,
		name: crag.name,
		region: crag.region,
		description: crag.description,
		environment: crag.environment,
		defaultBoltedYear: crag.default_bolted_year,
		lng: crag.lng,
		lat: crag.lat,
		openbetaUuid: crag.openbeta_uuid,
		organization: crag.org_name ? { name: crag.org_name, website: crag.org_website } : null,
		routes: summaries,
		health: cragHealthFor(summaries.map((r) => ({ risk: r.risk, traffic: r.traffic }))),
		stats: {
			bolts: bolts.filter((b) => b.kind === 'bolt').length,
			anchors: bolts.filter((b) => b.kind === 'anchor').length,
			replacedThisYear: stats?.replaced_this_year ?? 0,
			lastReplacement: stats?.last_replacement ?? null
		}
	};
}

export interface ReportView {
	id: string;
	boltId: string;
	issue: Issue;
	severity: Severity;
	note: string | null;
	status: ReportStatus;
	reporterName: string | null;
	photoId: string | null;
	observedOn: string;
	createdAt: string;
	resolvedAt: string | null;
	resolutionNote: string | null;
}

export interface InstallationView {
	id: string;
	boltId: string;
	installedOn: string;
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
	crew: string | null;
	notes: string | null;
	photoId: string | null;
	installedByName: string | null;
}

export interface RouteDetail {
	crag: { id: string; slug: string; name: string; environment: Environment };
	route: {
		id: string;
		slug: string;
		name: string;
		grade: string | null;
		sector: string | null;
		routeType: RouteType;
		traffic: number;
		lengthM: number | null;
		boltedYear: number | null;
		firstAscent: string | null;
		description: string | null;
		lng: number | null;
		lat: number | null;
		openbetaUuid: string | null;
		topo: { photoId: string; width: number | null; height: number | null } | null;
	};
	bolts: (ScoredBolt & { reports: ReportView[]; installations: InstallationView[] })[];
	risk: RouteRisk;
}

const num = (v: string | number | null) => (v === null ? null : Number(v));

export async function getRoute(
	sql: Sql,
	cragSlug: string,
	routeSlug: string
): Promise<RouteDetail | null> {
	const [row] = await sql`
		SELECT r.id, r.slug, r.name, r.grade, r.sector, r.route_type, r.traffic, r.length_m,
			r.bolted_year, r.first_ascent, r.description, r.openbeta_uuid,
			ST_X(r.location::geometry) AS lng, ST_Y(r.location::geometry) AS lat,
			p.id AS topo_id, p.width AS topo_width, p.height AS topo_height,
			c.id AS crag_id, c.slug AS crag_slug, c.name AS crag_name, c.environment
		FROM routes r
		JOIN crags c ON c.id = r.crag_id
		LEFT JOIN photos p ON p.id = r.topo_photo_id
		WHERE c.slug = ${cragSlug} AND r.slug = ${routeSlug}
	`;
	if (!row) return null;

	const [bolts, reports, installs] = await Promise.all([
		loadScoredBolts(sql, { routeId: row.id }),
		sql`
			SELECT br.id, br.bolt_id, br.issue, br.severity, br.note, br.status, br.photo_id,
				COALESCE(u.display_name, br.reporter_name) AS reporter_name,
				to_char(br.observed_on, 'YYYY-MM-DD') AS observed_on,
				br.created_at, br.resolved_at, br.resolution_note
			FROM bolt_reports br
			JOIN bolts b ON b.id = br.bolt_id
			LEFT JOIN users u ON u.id = br.reporter_id
			WHERE b.route_id = ${row.id}
			ORDER BY br.created_at DESC
		`,
		sql`
			SELECT i.*, to_char(i.installed_on, 'YYYY-MM-DD') AS installed_on_text, u.display_name
			FROM installations i
			JOIN bolts b ON b.id = i.bolt_id
			LEFT JOIN users u ON u.id = i.installed_by
			WHERE b.route_id = ${row.id}
			ORDER BY i.installed_on DESC, i.created_at DESC
		`
	]);

	const reportViews = reports.map((r): ReportView => ({
		id: r.id,
		boltId: r.bolt_id,
		issue: r.issue,
		severity: r.severity,
		note: r.note,
		status: r.status,
		reporterName: r.reporter_name,
		photoId: r.photo_id,
		observedOn: r.observed_on,
		createdAt: new Date(r.created_at).toISOString(),
		resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : null,
		resolutionNote: r.resolution_note
	}));
	const installViews = installs.map((i): InstallationView => ({
		id: i.id,
		boltId: i.bolt_id,
		installedOn: i.installed_on_text,
		brand: i.brand,
		model: i.model,
		steelGrade: i.steel_grade,
		method: i.method,
		diameterMm: num(i.diameter_mm),
		lengthMm: num(i.length_mm),
		isOriginal: i.is_original,
		removedHardware: i.removed_hardware,
		fundingSource: i.funding_source,
		volunteerHours: num(i.volunteer_hours),
		costCents: i.cost_cents,
		crew: i.crew,
		notes: i.notes,
		photoId: i.photo_id,
		installedByName: i.display_name
	}));
	const reportsByBolt = groupBy(reportViews, (r) => r.boltId);
	const installsByBolt = groupBy(installViews, (i) => i.boltId);

	return {
		crag: {
			id: row.crag_id,
			slug: row.crag_slug,
			name: row.crag_name,
			environment: row.environment
		},
		route: {
			id: row.id,
			slug: row.slug,
			name: row.name,
			grade: row.grade,
			sector: row.sector,
			routeType: row.route_type,
			traffic: row.traffic,
			lengthM: num(row.length_m),
			boltedYear: row.bolted_year,
			firstAscent: row.first_ascent,
			description: row.description,
			lng: row.lng,
			lat: row.lat,
			openbetaUuid: row.openbeta_uuid,
			topo: row.topo_id
				? { photoId: row.topo_id, width: row.topo_width, height: row.topo_height }
				: null
		},
		bolts: bolts.map((b) => ({
			...b,
			reports: reportsByBolt.get(b.id) ?? [],
			installations: installsByBolt.get(b.id) ?? []
		})),
		risk: routeRiskFor(bolts, row.traffic)
	};
}

export interface WorkItem {
	crag: { slug: string; name: string };
	route: RouteSummary;
	bolts: {
		id: string;
		position: number;
		kind: BoltKind;
		hazard: number;
		band: Band;
		reasons: string[];
		openReports: number;
	}[];
}

/** Every route that needs attention, most urgent and busiest first. */
export async function workQueue(sql: Sql, opts: { cragId?: string; limit?: number } = {}) {
	const [crags, routes, bolts] = await Promise.all([
		sql<{ id: string; slug: string; name: string }[]>`SELECT id, slug, name FROM crags`,
		opts.cragId
			? sql<RawRoute[]>`SELECT ${ROUTE_COLUMNS(sql)} FROM routes r WHERE r.crag_id = ${opts.cragId}`
			: sql<RawRoute[]>`SELECT ${ROUTE_COLUMNS(sql)} FROM routes r`,
		loadScoredBolts(sql, opts.cragId ? { cragId: opts.cragId } : { all: true })
	]);
	const cragById = new Map(crags.map((c) => [c.id, c]));
	const boltsByRoute = groupBy(bolts, (b) => b.routeId);
	const items: WorkItem[] = [];
	for (const r of routes) {
		const rb = boltsByRoute.get(r.id);
		const summary = toRouteSummary(r, rb);
		if (summary.risk.hazard < 25) continue;
		const crag = cragById.get(r.crag_id)!;
		items.push({
			crag: { slug: crag.slug, name: crag.name },
			route: summary,
			bolts: (rb ?? [])
				.filter((b) => b.risk.hazard >= 25)
				.sort((a, b) => b.risk.hazard - a.risk.hazard)
				.map((b) => ({
					id: b.id,
					position: b.position,
					kind: b.kind,
					hazard: b.risk.hazard,
					band: b.risk.band,
					reasons: b.risk.reasons,
					openReports: b.openReports.length
				}))
		});
	}
	items.sort((a, b) => b.route.risk.priority - a.route.risk.priority);
	return opts.limit ? items.slice(0, opts.limit) : items;
}

export interface ActivityItem {
	type: 'report' | 'installation';
	id: string;
	at: string;
	cragSlug: string;
	cragName: string;
	routeSlug: string;
	routeName: string;
	boltKind: BoltKind;
	boltPosition: number;
	issue?: Issue;
	severity?: Severity;
	status?: ReportStatus;
	who: string | null;
	detail: string | null;
	photoId: string | null;
}

export async function recentActivity(sql: Sql, limit = 12): Promise<ActivityItem[]> {
	const rows = await sql`
		(
			SELECT 'report' AS type, br.id, br.created_at AS at, c.slug AS crag_slug, c.name AS crag_name,
				r.slug AS route_slug, r.name AS route_name, b.kind, b.position, br.issue, br.severity,
				br.status, COALESCE(u.display_name, br.reporter_name) AS who, br.note AS detail, br.photo_id
			FROM bolt_reports br
			JOIN bolts b ON b.id = br.bolt_id JOIN routes r ON r.id = b.route_id JOIN crags c ON c.id = r.crag_id
			LEFT JOIN users u ON u.id = br.reporter_id
			WHERE br.status <> 'dismissed'
		)
		UNION ALL
		(
			SELECT 'installation', i.id, i.installed_on::timestamptz + (i.created_at - date_trunc('day', i.created_at)),
				c.slug, c.name, r.slug, r.name, b.kind, b.position, NULL, NULL, NULL,
				COALESCE(i.crew, u.display_name),
				concat_ws(' · ', NULLIF(concat_ws(' ', i.brand, i.model), ''), i.steel_grade, i.method),
				i.photo_id
			FROM installations i
			JOIN bolts b ON b.id = i.bolt_id JOIN routes r ON r.id = b.route_id JOIN crags c ON c.id = r.crag_id
			LEFT JOIN users u ON u.id = i.installed_by
			WHERE NOT i.is_original
		)
		ORDER BY at DESC
		LIMIT ${limit}
	`;
	return rows.map((r) => ({
		type: r.type,
		id: r.id,
		at: new Date(r.at).toISOString(),
		cragSlug: r.crag_slug,
		cragName: r.crag_name,
		routeSlug: r.route_slug,
		routeName: r.route_name,
		boltKind: r.kind,
		boltPosition: r.position,
		issue: r.issue ?? undefined,
		severity: r.severity ?? undefined,
		status: r.status ?? undefined,
		who: r.who,
		detail: r.detail,
		photoId: r.photo_id
	}));
}

export interface OpenReportRow extends ReportView {
	cragSlug: string;
	cragName: string;
	routeSlug: string;
	routeName: string;
	boltKind: BoltKind;
	boltPosition: number;
}

export async function openReports(sql: Sql): Promise<OpenReportRow[]> {
	const rows = await sql`
		SELECT br.id, br.bolt_id, br.issue, br.severity, br.note, br.status, br.photo_id,
			COALESCE(u.display_name, br.reporter_name) AS reporter_name,
			to_char(br.observed_on, 'YYYY-MM-DD') AS observed_on, br.created_at, br.resolved_at,
			br.resolution_note, c.slug AS crag_slug, c.name AS crag_name, r.slug AS route_slug,
			r.name AS route_name, b.kind, b.position
		FROM bolt_reports br
		JOIN bolts b ON b.id = br.bolt_id JOIN routes r ON r.id = b.route_id JOIN crags c ON c.id = r.crag_id
		LEFT JOIN users u ON u.id = br.reporter_id
		WHERE br.status IN ('open', 'acknowledged') AND br.issue <> 'ok'
		ORDER BY br.severity DESC, br.created_at ASC
	`;
	return rows.map((r) => ({
		id: r.id,
		boltId: r.bolt_id,
		issue: r.issue,
		severity: r.severity,
		note: r.note,
		status: r.status,
		reporterName: r.reporter_name,
		photoId: r.photo_id,
		observedOn: r.observed_on,
		createdAt: new Date(r.created_at).toISOString(),
		resolvedAt: null,
		resolutionNote: null,
		cragSlug: r.crag_slug,
		cragName: r.crag_name,
		routeSlug: r.route_slug,
		routeName: r.route_name,
		boltKind: r.kind,
		boltPosition: r.position
	}));
}

export async function listUsers(sql: Sql) {
	return sql<{ id: string; email: string; display_name: string; role: Role; created_at: Date }[]>`
		SELECT id, email, display_name, role, created_at FROM users ORDER BY created_at
	`;
}

export async function listOrganizations(sql: Sql) {
	return sql<{ id: string; name: string }[]>`SELECT id, name FROM organizations ORDER BY name`;
}

export async function fundingSources(sql: Sql): Promise<string[]> {
	const rows = await sql<{ funding_source: string }[]>`
		SELECT DISTINCT funding_source FROM installations
		WHERE funding_source IS NOT NULL AND funding_source <> '' ORDER BY funding_source
	`;
	return rows.map((r) => r.funding_source);
}
