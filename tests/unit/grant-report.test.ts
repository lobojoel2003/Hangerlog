import { describe, expect, it } from 'vitest';
import {
	buildGrantReport,
	crewNames,
	formatUsd,
	grantReportCsv,
	type InstallationRow
} from '../../src/lib/grant-report';

function row(over: Partial<InstallationRow>): InstallationRow {
	return {
		id: crypto.randomUUID(),
		installedOn: '2026-05-01',
		boltKind: 'bolt',
		boltPosition: 1,
		routeId: 'r1',
		routeName: 'Route One',
		routeGrade: '5.10a',
		cragId: 'c1',
		cragName: 'Crag One',
		brand: 'Fixe',
		model: 'Glue-in',
		steelGrade: '316',
		method: 'glue-in',
		diameterMm: 10,
		removedHardware: null,
		fundingSource: 'Grant A',
		volunteerHours: 1.5,
		costCents: 2350,
		crew: 'Ana, Ben and Cy',
		installedByName: 'Rowan',
		resolvedReports: 0,
		...over
	};
}

describe('crewNames', () => {
	it('splits free-text crews', () => {
		expect(crewNames('Ana, Ben and Cy')).toEqual(['Ana', 'Ben', 'Cy']);
		expect(crewNames('Ana & Ben; Cy\nDee')).toEqual(['Ana', 'Ben', 'Cy', 'Dee']);
		expect(crewNames(null)).toEqual([]);
	});
});

describe('buildGrantReport', () => {
	const rows = [
		row({ boltPosition: 1 }),
		row({ boltPosition: 2, resolvedReports: 2 }),
		row({ boltKind: 'anchor', boltPosition: 3, costCents: 4700, volunteerHours: 3 }),
		row({
			routeId: 'r2',
			routeName: 'Route Two',
			cragId: 'c2',
			cragName: 'Crag Two',
			steelGrade: 'titanium',
			brand: null,
			fundingSource: null,
			installedOn: '2026-06-02',
			crew: 'Dee',
			installedByName: null,
			volunteerHours: null,
			costCents: null
		})
	];
	const report = buildGrantReport(rows, { from: '2026-01-01', to: '2026-12-31' });

	it('totals bolts, anchors, routes and crags', () => {
		expect(report.totals).toMatchObject({
			installations: 4,
			bolts: 3,
			anchors: 1,
			routes: 2,
			crags: 2,
			workDays: 2,
			reportsResolved: 2,
			costCents: 2350 * 2 + 4700
		});
		expect(report.totals.volunteerHours).toBe(6);
	});

	it('counts distinct volunteers from crews and installers', () => {
		// Ana, Ben, Cy, Rowan, Dee
		expect(report.totals.volunteers).toBe(5);
	});

	it('breaks down hardware and funding', () => {
		expect(report.bySteel).toEqual([
			{ key: '316', label: 'Stainless 316', count: 3 },
			{ key: 'titanium', label: 'Titanium', count: 1 }
		]);
		expect(report.byBrand.map((b) => b.label)).toEqual(['Fixe', 'Unspecified']);
		expect(report.byFunding[0]).toMatchObject({ label: 'Grant A', count: 3 });
	});

	it('summarises by crag, busiest first', () => {
		expect(report.byCrag[0]).toEqual({
			cragId: 'c1',
			cragName: 'Crag One',
			routes: 1,
			bolts: 2,
			anchors: 1
		});
		expect(report.byCrag[1].cragName).toBe('Crag Two');
	});

	it('handles an empty period', () => {
		const empty = buildGrantReport([]);
		expect(empty.totals.installations).toBe(0);
		expect(empty.byCrag).toEqual([]);
	});

	it('exports a CSV with one line per installation', () => {
		const csv = grantReportCsv(report);
		const lines = csv.trim().split('\r\n');
		expect(lines).toHaveLength(5);
		expect(lines[0]).toContain('funding_source');
		expect(lines[1]).toContain('"Ana, Ben and Cy"');
		expect(lines[3]).toContain(',anchor,anchor,');
		expect(lines[1]).toContain('23.50');
	});
});

describe('formatUsd', () => {
	it('formats cents as dollars', () => {
		expect(formatUsd(90550)).toBe('$905.50');
	});
});
