// Runs against a real Postgres + PostGIS. Set TEST_DATABASE_URL to a disposable database;
// the schema is dropped and re-created. Skipped when TEST_DATABASE_URL is not set.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { areaFromJson, planImport } from '../../src/lib/openbeta';
import { applyImport } from '../../src/lib/server/importer';
import { loadScoredBolts } from '../../src/lib/server/health';
import {
	createReport,
	createRoute,
	logInstallation,
	setBoltCount
} from '../../src/lib/server/mutations';
import { getCrag, getRoute, workQueue } from '../../src/lib/server/queries';
import { buildGrantReport } from '../../src/lib/grant-report';
import { loadInstallationRows } from '../../src/lib/server/grant';

const url = process.env.TEST_DATABASE_URL;
const fixture = JSON.parse(
	readFileSync(new URL('../fixtures/openbeta-area.json', import.meta.url), 'utf8')
);

describe.skipIf(!url)('database', () => {
	let sql: postgres.Sql;

	beforeAll(() => {
		execFileSync('node', ['scripts/migrate.js', '--reset'], {
			env: { ...process.env, DATABASE_URL: url, NODE_ENV: 'test' },
			stdio: 'pipe'
		});
		sql = postgres(url!, { max: 2, onnotice: () => {}, transform: { undefined: null } });
	});

	afterAll(async () => {
		await sql?.end();
	});

	it('imports an OpenBeta area and re-imports idempotently', async () => {
		const plan = planImport(areaFromJson(fixture));
		const first = await applyImport(sql, plan, { environment: 'humid', defaultBoltedYear: 1990 });
		expect(first).toMatchObject({
			cragSlug: 'fixture-bluffs',
			cragCreated: true,
			routesCreated: 3,
			boltsCreated: 9 + 7
		});
		expect(first.routesWithoutBoltCount).toBe(1);

		const second = await applyImport(sql, plan, { environment: 'humid' });
		expect(second).toMatchObject({
			cragCreated: false,
			routesCreated: 0,
			routesUpdated: 3,
			boltsCreated: 0
		});

		const crag = await getCrag(sql, 'fixture-bluffs');
		expect(crag?.routes).toHaveLength(3);
		expect(crag?.environment).toBe('humid');
		expect(crag?.lat).toBeCloseTo(47.1234);
	});

	it('scores old unreported bolts by age and never as urgent', async () => {
		const route = await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues');
		expect(route?.bolts).toHaveLength(9);
		expect(route?.bolts.at(-1)?.kind).toBe('anchor');
		// 1990 plated steel in a humid climate is far past its life, but nobody reported it.
		expect(route?.risk.band).toBe('replace');
	});

	it('deduplicates reports by client id and makes critical reports urgent', async () => {
		const route = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		const bolt = route.bolts[0];
		const clientId = crypto.randomUUID();
		const report = {
			boltId: bolt.id,
			clientId,
			reporterId: null,
			reporterName: 'Test',
			issue: 'cracked_hanger' as const,
			severity: 4 as const,
			note: 'cracked',
			photoId: null,
			observedOn: null
		};
		const a = await createReport(sql, report);
		const b = await createReport(sql, report);
		expect(a.duplicate).toBe(false);
		expect(b).toEqual({ id: a.id, duplicate: true });

		const [{ count }] =
			await sql`SELECT count(*)::int AS count FROM bolt_reports WHERE bolt_id = ${bolt.id}`;
		expect(count).toBe(1);

		const after = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		expect(after.risk.band).toBe('urgent');
		const queue = await workQueue(sql);
		expect(queue[0].route.slug).toBe('second-bolt-blues');
	});

	it('stores "looks good" check-ins as closed inspections', async () => {
		const route = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		const bolt = route.bolts[4];
		await createReport(sql, {
			boltId: bolt.id,
			clientId: null,
			reporterId: null,
			reporterName: null,
			issue: 'ok',
			severity: 3,
			note: null,
			photoId: null,
			observedOn: null
		});
		const [row] = await sql`SELECT status, severity FROM bolt_reports WHERE bolt_id = ${bolt.id}`;
		expect(row).toMatchObject({ status: 'resolved', severity: 0 });
		const scored = await loadScoredBolts(sql, { routeId: route.route.id });
		expect(scored.find((b) => b.id === bolt.id)?.lastInspected).toBe(
			new Date().toISOString().slice(0, 10)
		);
	});

	it('logs a replacement, closes open reports and feeds the grant report', async () => {
		const route = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		const bolt = route.bolts[0];
		const today = new Date().toISOString().slice(0, 10);
		const result = await logInstallation(sql, {
			boltId: bolt.id,
			installedOn: today,
			installedBy: null,
			crew: 'Ana and Ben',
			brand: 'Fixe',
			model: 'Glue-in staple',
			steelGrade: '316',
			method: 'glue-in',
			diameterMm: 10,
			lengthMm: 100,
			isOriginal: false,
			removedHardware: 'plated bolt',
			fundingSource: 'Test Grant',
			volunteerHours: 1.5,
			costCents: 2350,
			notes: null,
			photoId: null
		});
		expect(result.resolved).toBe(1);

		const after = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		expect(after.bolts[0].openReports).toHaveLength(0);
		expect(after.bolts[0].risk.band).toBe('good');
		expect(after.bolts[0].hardware?.steelGrade).toBe('316');

		const rows = await loadInstallationRows(sql, {
			from: null,
			to: null,
			cragId: null,
			fundingSource: 'Test Grant'
		});
		const report = buildGrantReport(rows);
		expect(report.totals).toMatchObject({
			bolts: 1,
			anchors: 0,
			reportsResolved: 1,
			volunteers: 2,
			costCents: 2350
		});
	});

	it('resizes the bolt line but never deletes bolts with history', async () => {
		const route = (await getRoute(sql, 'fixture-bluffs', 'second-bolt-blues'))!;
		await expect(setBoltCount(sql, route.route.id, 0, true)).rejects.toThrow(
			'reports or installations'
		);

		const pocket = (await getRoute(sql, 'fixture-bluffs', 'corner-pocket'))!;
		expect(pocket.bolts).toHaveLength(0);
		await setBoltCount(sql, pocket.route.id, 5, true);
		let bolts = (await getRoute(sql, 'fixture-bluffs', 'corner-pocket'))!.bolts;
		expect(bolts.map((b) => `${b.kind}:${b.position}`)).toEqual([
			'bolt:1',
			'bolt:2',
			'bolt:3',
			'bolt:4',
			'bolt:5',
			'anchor:6'
		]);
		await setBoltCount(sql, pocket.route.id, 3, true);
		bolts = (await getRoute(sql, 'fixture-bluffs', 'corner-pocket'))!.bolts;
		expect(bolts.map((b) => `${b.kind}:${b.position}`)).toEqual([
			'bolt:1',
			'bolt:2',
			'bolt:3',
			'anchor:4'
		]);
	});

	it('creates routes with unique slugs and an anchor', async () => {
		const crag = (await getCrag(sql, 'fixture-bluffs'))!;
		const input = {
			name: 'New',
			grade: '5.9',
			sector: null,
			routeType: 'sport' as const,
			lengthM: 20,
			traffic: 3,
			boltedYear: 2020,
			firstAscent: null,
			description: null,
			lng: -121.5,
			lat: 47.1
		};
		const slug = await createRoute(sql, crag.id, input, 4);
		expect(slug).toBe('new-2'); // "new" is reserved for /routes/new
		const route = (await getRoute(sql, 'fixture-bluffs', slug))!;
		expect(route.bolts).toHaveLength(5);
		expect(route.route.lng).toBeCloseTo(-121.5);
	});
});
