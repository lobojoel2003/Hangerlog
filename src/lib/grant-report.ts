// Turns logged installations into the summary that anchor-replacement funders ask for:
// how many bolts and anchors were replaced, on which routes, with what hardware,
// how many volunteer hours went in and what it cost.

import { toCsv } from './csv.ts';
import type { BoltKind, Method, SteelGrade } from './domain.ts';
import { METHOD_LABELS, STEEL_LABELS } from './domain.ts';

export interface InstallationRow {
	id: string;
	installedOn: string; // YYYY-MM-DD
	boltKind: BoltKind;
	boltPosition: number;
	routeId: string;
	routeName: string;
	routeGrade: string | null;
	cragId: string;
	cragName: string;
	brand: string | null;
	model: string | null;
	steelGrade: SteelGrade;
	method: Method;
	diameterMm: number | null;
	removedHardware: string | null;
	fundingSource: string | null;
	volunteerHours: number | null;
	costCents: number | null;
	crew: string | null;
	installedByName: string | null;
	resolvedReports: number;
}

export interface Breakdown {
	key: string;
	label: string;
	count: number;
}

export interface CragSummary {
	cragId: string;
	cragName: string;
	routes: number;
	bolts: number;
	anchors: number;
}

export interface GrantReport {
	from: string | null;
	to: string | null;
	fundingSource: string | null;
	totals: {
		installations: number;
		bolts: number;
		anchors: number;
		routes: number;
		crags: number;
		volunteerHours: number;
		costCents: number;
		volunteers: number;
		reportsResolved: number;
		workDays: number;
	};
	bySteel: Breakdown[];
	byMethod: Breakdown[];
	byBrand: Breakdown[];
	byCrag: CragSummary[];
	byFunding: Breakdown[];
	rows: InstallationRow[];
}

function tally<T extends string>(items: T[], label: (k: T) => string): Breakdown[] {
	const counts = new Map<T, number>();
	for (const k of items) counts.set(k, (counts.get(k) ?? 0) + 1);
	return [...counts.entries()]
		.map(([key, count]) => ({ key, label: label(key), count }))
		.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Crew is free text like "Ana, Ben & Cy" — split it into names to count volunteers. */
export function crewNames(crew: string | null): string[] {
	if (!crew) return [];
	return crew
		.split(/,|;|&|\band\b|\n/i)
		.map((s) => s.trim())
		.filter(Boolean);
}

export function buildGrantReport(
	rows: InstallationRow[],
	filter: { from?: string | null; to?: string | null; fundingSource?: string | null } = {}
): GrantReport {
	const routes = new Set<string>();
	const crags = new Map<string, CragSummary & { routeIds: Set<string> }>();
	const volunteers = new Set<string>();
	const days = new Set<string>();
	let bolts = 0;
	let anchors = 0;
	let hours = 0;
	let cost = 0;
	let reportsResolved = 0;

	for (const r of rows) {
		routes.add(r.routeId);
		days.add(r.installedOn);
		if (r.boltKind === 'anchor') anchors++;
		else bolts++;
		hours += r.volunteerHours ?? 0;
		cost += r.costCents ?? 0;
		reportsResolved += r.resolvedReports;
		for (const name of crewNames(r.crew)) volunteers.add(name.toLowerCase());
		if (r.installedByName) volunteers.add(r.installedByName.toLowerCase());

		let c = crags.get(r.cragId);
		if (!c) {
			c = {
				cragId: r.cragId,
				cragName: r.cragName,
				routes: 0,
				bolts: 0,
				anchors: 0,
				routeIds: new Set()
			};
			crags.set(r.cragId, c);
		}
		c.routeIds.add(r.routeId);
		if (r.boltKind === 'anchor') c.anchors++;
		else c.bolts++;
	}

	const byCrag = [...crags.values()]
		.map(({ routeIds, ...c }) => ({ ...c, routes: routeIds.size }))
		.sort(
			(a, b) => b.bolts + b.anchors - (a.bolts + a.anchors) || a.cragName.localeCompare(b.cragName)
		);

	return {
		from: filter.from ?? null,
		to: filter.to ?? null,
		fundingSource: filter.fundingSource ?? null,
		totals: {
			installations: rows.length,
			bolts,
			anchors,
			routes: routes.size,
			crags: crags.size,
			volunteerHours: Math.round(hours * 100) / 100,
			costCents: cost,
			volunteers: volunteers.size,
			reportsResolved,
			workDays: days.size
		},
		bySteel: tally(
			rows.map((r) => r.steelGrade),
			(k) => STEEL_LABELS[k]
		),
		byMethod: tally(
			rows.map((r) => r.method),
			(k) => METHOD_LABELS[k]
		),
		byBrand: tally(
			rows.map((r) => (r.brand?.trim() || 'Unspecified') as string),
			(k) => k
		),
		byFunding: tally(
			rows.map((r) => (r.fundingSource?.trim() || 'Unspecified') as string),
			(k) => k
		),
		byCrag,
		rows
	};
}

export function grantReportCsv(report: GrantReport): string {
	return toCsv(
		[
			'date',
			'crag',
			'route',
			'grade',
			'position',
			'kind',
			'brand',
			'model',
			'steel',
			'method',
			'diameter_mm',
			'removed_hardware',
			'funding_source',
			'volunteer_hours',
			'cost_usd',
			'crew',
			'reports_resolved'
		],
		report.rows.map((r) => [
			r.installedOn,
			r.cragName,
			r.routeName,
			r.routeGrade,
			r.boltKind === 'anchor' ? 'anchor' : r.boltPosition,
			r.boltKind,
			r.brand,
			r.model,
			STEEL_LABELS[r.steelGrade],
			METHOD_LABELS[r.method],
			r.diameterMm,
			r.removedHardware,
			r.fundingSource,
			r.volunteerHours,
			r.costCents === null ? null : (r.costCents / 100).toFixed(2),
			r.crew,
			r.resolvedReports
		])
	);
}

export function formatUsd(cents: number): string {
	return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
