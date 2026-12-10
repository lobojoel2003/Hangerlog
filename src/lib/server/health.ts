// Loads bolts with their open reports and current hardware, then scores them with $lib/risk.

import type { BoltKind, Environment, Issue, Method, Severity, SteelGrade } from '#lib/domain.ts';
import {
	scoreBolt,
	scoreCrag,
	scoreRoute,
	type BoltRisk,
	type CragHealth,
	type RouteRisk
} from '#lib/risk.ts';
import type { Sql } from './db';

export interface BoltRow {
	id: string;
	routeId: string;
	cragId: string;
	position: number;
	kind: BoltKind;
	label: string | null;
	topoX: number | null;
	topoY: number | null;
	hardware: {
		installedOn: string;
		steelGrade: SteelGrade;
		method: Method;
		brand: string | null;
		model: string | null;
	} | null;
	openReports: { issue: Issue; severity: Severity }[];
	lastInspected: string | null;
}

export interface ScoredBolt extends BoltRow {
	risk: BoltRisk;
}

interface RawBolt {
	id: string;
	route_id: string;
	crag_id: string;
	position: number;
	kind: BoltKind;
	label: string | null;
	topo_x: number | null;
	topo_y: number | null;
	traffic: number;
	bolted_year: number | null;
	default_bolted_year: number | null;
	environment: Environment;
	route_bolt_count: number;
	hw_installed_on: string | null;
	hw_steel_grade: SteelGrade | null;
	hw_method: Method | null;
	hw_brand: string | null;
	hw_model: string | null;
	open_reports: { issue: Issue; severity: Severity }[] | null;
	last_inspected: string | null;
}

export type Scope = { cragId: string } | { routeId: string } | { all: true };

export async function loadScoredBolts(sql: Sql, scope: Scope, now = new Date()) {
	const where =
		'routeId' in scope
			? sql`WHERE b.route_id = ${scope.routeId}`
			: 'cragId' in scope
				? sql`WHERE r.crag_id = ${scope.cragId}`
				: sql``;

	const rows = await sql<RawBolt[]>`
		SELECT
			b.id, b.route_id, r.crag_id, b.position, b.kind, b.label, b.topo_x, b.topo_y,
			r.traffic, r.bolted_year, c.default_bolted_year, c.environment,
			count(*) OVER (PARTITION BY b.route_id)::int AS route_bolt_count,
			to_char(hw.installed_on, 'YYYY-MM-DD') AS hw_installed_on,
			hw.steel_grade AS hw_steel_grade, hw.method AS hw_method,
			hw.brand AS hw_brand, hw.model AS hw_model,
			rep.open_reports,
			to_char(greatest(rep.last_report, hw.installed_on), 'YYYY-MM-DD') AS last_inspected
		FROM bolts b
		JOIN routes r ON r.id = b.route_id
		JOIN crags c ON c.id = r.crag_id
		LEFT JOIN LATERAL (
			SELECT i.installed_on, i.steel_grade, i.method, i.brand, i.model
			FROM installations i
			WHERE i.bolt_id = b.id
			ORDER BY i.installed_on DESC, i.created_at DESC
			LIMIT 1
		) hw ON true
		LEFT JOIN LATERAL (
			SELECT
				json_agg(json_build_object('issue', br.issue, 'severity', br.severity))
					FILTER (WHERE br.status IN ('open', 'acknowledged') AND br.issue <> 'ok') AS open_reports,
				max(br.observed_on) AS last_report
			FROM bolt_reports br
			WHERE br.bolt_id = b.id AND br.status <> 'dismissed'
		) rep ON true
		${where}
		ORDER BY b.route_id, b.position
	`;

	return rows.map((r): ScoredBolt => {
		const installedYear = r.hw_installed_on ? Number(r.hw_installed_on.slice(0, 4)) : null;
		const bolt: BoltRow = {
			id: r.id,
			routeId: r.route_id,
			cragId: r.crag_id,
			position: r.position,
			kind: r.kind,
			label: r.label,
			topoX: r.topo_x,
			topoY: r.topo_y,
			hardware:
				r.hw_installed_on && r.hw_steel_grade && r.hw_method
					? {
							installedOn: r.hw_installed_on,
							steelGrade: r.hw_steel_grade,
							method: r.hw_method,
							brand: r.hw_brand,
							model: r.hw_model
						}
					: null,
			openReports: r.open_reports ?? [],
			lastInspected: r.last_inspected
		};
		const risk = scoreBolt(
			{
				kind: r.kind,
				position: r.position,
				routeBoltCount: r.route_bolt_count,
				openReports: bolt.openReports,
				hardware:
					installedYear !== null && bolt.hardware
						? { installedYear, steelGrade: bolt.hardware.steelGrade, method: bolt.hardware.method }
						: null,
				routeBoltedYear: r.bolted_year,
				cragBoltedYear: r.default_bolted_year,
				environment: r.environment,
				lastInspected: r.last_inspected ? new Date(r.last_inspected) : null
			},
			now
		);
		return { ...bolt, risk };
	});
}

export function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
	const map = new Map<K, T[]>();
	for (const item of items) {
		const k = key(item);
		const list = map.get(k);
		if (list) list.push(item);
		else map.set(k, [item]);
	}
	return map;
}

const EMPTY_ROUTE_RISK: RouteRisk = {
	hazard: 0,
	priority: 0,
	band: 'good',
	boltsByBand: { good: 0, watch: 0, replace: 0, urgent: 0 },
	worstBoltIndex: null,
	openReports: 0,
	lowConfidence: 0
};

export function routeRiskFor(bolts: ScoredBolt[] | undefined, traffic: number): RouteRisk {
	if (!bolts || bolts.length === 0) return EMPTY_ROUTE_RISK;
	return scoreRoute(
		bolts.map((b) => ({ risk: b.risk, openReports: b.openReports.length })),
		traffic
	);
}

export function cragHealthFor(routes: { risk: RouteRisk; traffic: number }[]): CragHealth {
	return scoreCrag(routes.filter((r) => r.risk !== EMPTY_ROUTE_RISK));
}
