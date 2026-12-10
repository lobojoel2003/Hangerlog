#!/usr/bin/env node
// Loads a fictional demo coalition: four made-up crags with routes, bolts, hardware history
// and condition reports. Nothing here describes real crags or real bolt conditions.
//
//   DATABASE_URL=... node scripts/seed.ts           seed an empty database
//   DATABASE_URL=... node scripts/seed.ts --force   wipe existing data first
//
// Demo accounts (password "hangerlog-demo"): admin@example.org, rebolter@example.org,
// climber@example.org. Do not seed a production database.

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { hashPassword } from '../src/lib/server/password.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, 'seed-assets');
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL is not set');
	process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });

type Issue =
	| 'spinner'
	| 'rust'
	| 'cracked_hanger'
	| 'loose_nut'
	| 'worn_anchor'
	| 'missing'
	| 'glue_failure'
	| 'ok';

interface SeedReport {
	bolt: number | 'anchor';
	issue: Issue;
	severity: number;
	daysAgo: number;
	note?: string;
	by?: string;
	photo?: string;
	status?: 'open' | 'acknowledged';
}

interface SeedInstall {
	bolts: (number | 'anchor')[] | 'all';
	date: string;
	brand?: string;
	model?: string;
	anchorModel?: string;
	steel: 'plated' | '304' | '316' | 'hcr' | 'titanium' | 'unknown';
	method: 'glue-in' | 'mechanical' | 'unknown';
	diameter?: number;
	original?: boolean;
	removed?: string;
	funding?: string;
	hoursPerBolt?: number;
	costPerBolt?: number;
	crew?: string;
	by?: 'rebolter' | 'admin';
}

interface SeedRoute {
	name: string;
	grade: string;
	sector?: string;
	traffic: number;
	bolts: number;
	boltedYear?: number;
	lengthM?: number;
	fa?: string;
	description?: string;
	topo?: { photo: string; x: number; drift?: number };
	reports?: SeedReport[];
	installs?: SeedInstall[];
	offset: [number, number];
}

interface SeedCrag {
	name: string;
	slug: string;
	region: string;
	environment: 'inland' | 'humid' | 'coastal' | 'desert' | 'alpine';
	defaultBoltedYear: number;
	lng: number;
	lat: number;
	description: string;
	routes: SeedRoute[];
}

/** ISO date `days` before today, so the demo always has recent work to report on. */
function ago(days: number): string {
	const d = new Date();
	d.setUTCDate(d.getUTCDate() - days);
	return d.toISOString().slice(0, 10);
}

const GRANT = 'Demo Rebolting Grant';
const GENERAL = 'Coalition general fund';

const CRAGS: SeedCrag[] = [
	{
		name: 'Tamarack Wall',
		slug: 'tamarack-wall',
		region: 'Cascade foothills (demo)',
		environment: 'humid',
		defaultBoltedYear: 1991,
		lng: -121.612,
		lat: 47.538,
		description:
			'A fictional 30 m gneiss wall in a damp forest, developed in the late 1980s with plated mechanical bolts. The busiest crag in the demo and the coalition’s top rebolting priority.',
		routes: [
			{
				name: 'Rust Never Sleeps',
				grade: '5.10b',
				sector: 'Main Wall',
				traffic: 5,
				bolts: 8,
				boltedYear: 1989,
				lengthM: 26,
				fa: '1989',
				description:
					'Sustained edging up the streaked face to a two-bolt chain anchor below the roof.',
				topo: { photo: 'topo-tamarack-1', x: 0.36, drift: 0.06 },
				offset: [0.0004, 0.0002],
				installs: [
					{
						bolts: 'all',
						date: '1989-06-10',
						brand: 'SMC',
						model: '3/8" hanger on 5-piece expansion bolt',
						anchorModel: 'Two bolts with chain',
						steel: 'plated',
						method: 'mechanical',
						diameter: 9.5,
						original: true
					}
				],
				reports: [
					{
						bolt: 3,
						issue: 'spinner',
						severity: 3,
						daysAgo: 6,
						note: 'Hanger turns a quarter turn by hand and the sleeve clicks. Rust bleeding below it.',
						by: 'Jess M.',
						photo: 'closeup-rusty'
					},
					{
						bolt: 3,
						issue: 'rust',
						severity: 2,
						daysAgo: 21,
						note: 'Heavy orange streak below the third bolt.',
						by: 'Sam K.'
					},
					{
						bolt: 'anchor',
						issue: 'worn_anchor',
						severity: 2,
						daysAgo: 34,
						note: 'Bottom link of the chain is grooved about a third through from top-roping.',
						by: 'Priya',
						status: 'acknowledged'
					},
					{ bolt: 6, issue: 'ok', severity: 0, daysAgo: 6, by: 'Jess M.' }
				]
			},
			{
				name: 'Second Thoughts',
				grade: '5.9',
				sector: 'Main Wall',
				traffic: 5,
				bolts: 7,
				boltedYear: 1992,
				lengthM: 22,
				topo: { photo: 'topo-tamarack-1', x: 0.7, drift: -0.05 },
				offset: [0.0006, 0.0001],
				installs: [
					{
						bolts: 'all',
						date: '1992-05-02',
						brand: 'Unknown',
						steel: 'plated',
						method: 'mechanical',
						diameter: 9.5,
						original: true
					},
					{
						bolts: 'all',
						date: ago(88),
						brand: 'Fixe',
						model: '10 mm glue-in staple',
						anchorModel: 'Glue-in anchor with rap ring',
						steel: '316',
						method: 'glue-in',
						diameter: 10,
						removed: '3/8" plated expansion bolts (1992), holes patched',
						funding: GRANT,
						hoursPerBolt: 1.5,
						costPerBolt: 2350,
						crew: 'Ana, Ben and Cy',
						by: 'rebolter'
					}
				]
			},
			{
				name: 'Spinner’s End',
				grade: '5.10d',
				sector: 'Main Wall',
				traffic: 4,
				bolts: 8,
				boltedYear: 1990,
				lengthM: 25,
				topo: { photo: 'topo-tamarack-2', x: 0.45, drift: 0.04 },
				offset: [0.0009, 0.0003],
				reports: [
					{
						bolt: 1,
						issue: 'cracked_hanger',
						severity: 4,
						daysAgo: 2,
						note: 'Visible crack through the first hanger next to the bolt hole. Stick-clipped the second instead.',
						by: 'Dee'
					},
					{
						bolt: 5,
						issue: 'loose_nut',
						severity: 2,
						daysAgo: 12,
						note: 'Nut backed off, finger tight.',
						by: 'Marco'
					}
				]
			},
			{
				name: 'Lichen Lunch',
				grade: '5.8',
				sector: 'Sunny Side',
				traffic: 4,
				bolts: 6,
				boltedYear: 1996,
				lengthM: 18,
				offset: [-0.0004, -0.0002],
				reports: [{ bolt: 2, issue: 'ok', severity: 0, daysAgo: 40, by: 'Casey Climber' }]
			},
			{
				name: 'Hanger Management',
				grade: '5.11a',
				sector: 'Sunny Side',
				traffic: 3,
				bolts: 10,
				boltedYear: 2012,
				lengthM: 30,
				offset: [-0.0007, -0.0001],
				installs: [
					{
						bolts: 'all',
						date: '2012-08-20',
						brand: 'Fixe',
						model: '10 mm wedge bolt + hanger',
						steel: '316',
						method: 'mechanical',
						diameter: 10,
						original: true
					}
				]
			},
			{
				name: 'Old Faithful',
				grade: '5.7',
				sector: 'Sunny Side',
				traffic: 5,
				bolts: 5,
				boltedYear: 1987,
				lengthM: 15,
				topo: { photo: 'topo-tamarack-2', x: 0.3, drift: 0.02 },
				offset: [-0.0009, 0.0002],
				reports: [
					{
						bolt: 'anchor',
						issue: 'worn_anchor',
						severity: 3,
						daysAgo: 9,
						note: 'Rap rings worn thin; everyone lowers off this one.',
						by: 'Lou'
					}
				]
			},
			{
				name: 'Quickdraw McGraw',
				grade: '5.10a',
				sector: 'Sunny Side',
				traffic: 2,
				bolts: 7,
				boltedYear: 2005,
				lengthM: 21,
				offset: [-0.0011, -0.0003],
				installs: [
					{
						bolts: 'all',
						date: '2005-07-01',
						brand: 'Powers',
						model: 'Power-Bolt 3/8"',
						steel: '304',
						method: 'mechanical',
						diameter: 9.5,
						original: true
					}
				]
			}
		]
	},
	{
		name: 'Ochre Canyon',
		slug: 'ochre-canyon',
		region: 'High desert (demo)',
		environment: 'desert',
		defaultBoltedYear: 2002,
		lng: -119.84,
		lat: 44.91,
		description:
			'A fictional welded-tuff canyon with short, steep sport routes. Dry climate, so even older stainless lasts; most work here is anchors.',
		routes: [
			{
				name: 'Sun Dial',
				grade: '5.10c',
				sector: 'East Fin',
				traffic: 4,
				bolts: 9,
				boltedYear: 1998,
				topo: { photo: 'topo-ochre-1', x: 0.5, drift: -0.07 },
				offset: [0.0005, 0.0004],
				installs: [
					{
						bolts: ['anchor'],
						date: ago(430),
						brand: 'Fixe',
						model: 'Ring anchor, glue-in',
						steel: '316',
						method: 'glue-in',
						diameter: 10,
						removed: 'Two mismatched plated hangers with webbing',
						funding: GENERAL,
						hoursPerBolt: 3,
						costPerBolt: 6400,
						crew: 'Rowan and Mia',
						by: 'rebolter'
					}
				]
			},
			{
				name: 'Dust Devil',
				grade: '5.11b',
				sector: 'East Fin',
				traffic: 3,
				bolts: 8,
				boltedYear: 2003,
				offset: [0.0008, 0.0002],
				installs: [
					{
						bolts: 'all',
						date: '2003-04-11',
						brand: 'Petzl',
						model: 'Coeur stainless hanger',
						steel: '304',
						method: 'mechanical',
						diameter: 10,
						original: true
					}
				]
			},
			{
				name: 'Rattlesnake Ramp',
				grade: '5.6',
				sector: 'West Fin',
				traffic: 5,
				bolts: 5,
				boltedYear: 1994,
				offset: [-0.0006, -0.0002],
				reports: [
					{
						bolt: 4,
						issue: 'rust',
						severity: 1,
						daysAgo: 60,
						note: 'Light surface rust only.',
						by: 'Kim'
					}
				],
				installs: [
					{
						bolts: [1, 2, 3, 4, 5, 'anchor'],
						date: ago(429),
						brand: 'Fixe',
						model: '10 mm glue-in staple',
						anchorModel: 'Glue-in anchor with rap ring',
						steel: '316',
						method: 'glue-in',
						diameter: 10,
						removed: '1994 plated 3/8" bolts',
						funding: GENERAL,
						hoursPerBolt: 1.25,
						costPerBolt: 2350,
						crew: 'Rowan and Mia',
						by: 'rebolter'
					}
				]
			},
			{
				name: 'Mirage',
				grade: '5.12a',
				sector: 'West Fin',
				traffic: 2,
				bolts: 11,
				boltedYear: 2008,
				offset: [-0.0009, 0.0001]
			},
			{
				name: 'Heat Shimmer',
				grade: '5.9+',
				sector: 'West Fin',
				traffic: 4,
				bolts: 7,
				boltedYear: 1999,
				offset: [-0.0003, 0.0003],
				reports: [
					{
						bolt: 2,
						issue: 'spinner',
						severity: 3,
						daysAgo: 15,
						note: 'Spins freely, nut is tight so it is probably the sleeve.',
						by: 'Alex R.'
					}
				]
			}
		]
	},
	{
		name: 'Sea Stack Point',
		slug: 'sea-stack-point',
		region: 'Outer coast (demo)',
		environment: 'coastal',
		defaultBoltedYear: 2004,
		lng: -124.02,
		lat: 46.31,
		description:
			'A fictional basalt sea cliff in the salt spray. 304 stainless from the early 2000s is at risk of stress corrosion cracking here; titanium glue-ins are the coalition standard.',
		routes: [
			{
				name: 'Salt Lick',
				grade: '5.10a',
				sector: 'Seaward Face',
				traffic: 4,
				bolts: 6,
				boltedYear: 2004,
				topo: { photo: 'topo-seastack-1', x: 0.55, drift: 0.05 },
				offset: [0.0003, 0.0002],
				installs: [
					{
						bolts: 'all',
						date: '2004-06-15',
						brand: 'Petzl',
						model: 'Coeur 304 hanger',
						steel: '304',
						method: 'mechanical',
						diameter: 10,
						original: true
					}
				],
				reports: [
					{
						bolt: 4,
						issue: 'rust',
						severity: 3,
						daysAgo: 18,
						note: 'Tea staining and pitting on the hanger; looks like the classic coastal stainless problem.',
						by: 'Noor',
						photo: 'closeup-rusty'
					}
				]
			},
			{
				name: 'Barnacle Bill',
				grade: '5.8',
				sector: 'Seaward Face',
				traffic: 3,
				bolts: 5,
				boltedYear: 2004,
				offset: [0.0006, 0.0001]
			},
			{
				name: 'Tidal Lock',
				grade: '5.11c',
				sector: 'Cove',
				traffic: 2,
				bolts: 7,
				offset: [-0.0005, -0.0001],
				installs: [
					{
						bolts: 'all',
						date: ago(200),
						brand: 'Titanium Climbing',
						model: 'Ti glue-in eye bolt',
						anchorModel: 'Ti glue-in anchor pair',
						steel: 'titanium',
						method: 'glue-in',
						diameter: 10,
						removed: '304 stainless hangers with cracks found at the bend',
						funding: GRANT,
						hoursPerBolt: 2,
						costPerBolt: 4200,
						crew: 'Rowan, Ana and Lou',
						by: 'rebolter'
					}
				]
			},
			{
				name: 'Spray Zone',
				grade: '5.10c',
				sector: 'Cove',
				traffic: 4,
				bolts: 6,
				boltedYear: 2001,
				offset: [-0.0008, 0.0002],
				reports: [
					{
						bolt: 'anchor',
						issue: 'cracked_hanger',
						severity: 4,
						daysAgo: 4,
						note: 'Hairline crack on the left anchor hanger. Backed up with a sling and cleaned the route.',
						by: 'Noor',
						photo: 'closeup-rusty'
					}
				]
			}
		]
	},
	{
		name: 'Juniper Towers',
		slug: 'juniper-towers',
		region: 'Basin and range (demo)',
		environment: 'desert',
		defaultBoltedYear: 2016,
		lng: -117.63,
		lat: 43.62,
		description:
			'A fictional newer area of rhyolite towers, bolted after 2015 with glue-ins. Healthy hardware; two routes imported from OpenBeta still need their bolts mapped.',
		routes: [
			{
				name: 'Pinyon Pillar',
				grade: '5.9',
				sector: 'North Tower',
				traffic: 4,
				bolts: 7,
				boltedYear: 2016,
				topo: { photo: 'topo-juniper-1', x: 0.48, drift: 0.04 },
				offset: [0.0003, 0.0003],
				installs: [
					{
						bolts: 'all',
						date: '2016-04-09',
						brand: 'Fixe',
						model: '10 mm glue-in staple',
						steel: '316',
						method: 'glue-in',
						diameter: 10,
						original: true
					}
				],
				reports: [{ bolt: 3, issue: 'ok', severity: 0, daysAgo: 25, by: 'Casey Climber' }]
			},
			{
				name: 'Cedar Waxwing',
				grade: '5.10b',
				sector: 'North Tower',
				traffic: 3,
				bolts: 8,
				boltedYear: 2017,
				offset: [0.0006, 0.0001]
			},
			{
				name: 'Ghost Ranch',
				grade: '5.11a',
				sector: 'South Tower',
				traffic: 2,
				bolts: 0,
				offset: [-0.0004, -0.0003],
				description: 'Imported from OpenBeta without a bolt count. Map the bolts on the next visit.'
			},
			{
				name: 'Dry Spell',
				grade: '5.10d',
				sector: 'South Tower',
				traffic: 3,
				bolts: 9,
				boltedYear: 2018,
				offset: [-0.0007, 0.0002]
			}
		]
	}
];

const USERS = [
	{ key: 'admin', email: 'admin@example.org', name: 'Avery (admin)', role: 'admin' },
	{ key: 'rebolter', email: 'rebolter@example.org', name: 'Rowan (rebolter)', role: 'rebolter' },
	{ key: 'climber', email: 'climber@example.org', name: 'Casey Climber', role: 'climber' }
] as const;

async function storePhoto(name: string, uploadedBy: string | null) {
	const id = randomUUID();
	const key = `photos/demo/${name}-${id.slice(0, 8)}.jpg`;
	const target = path.join(uploadDir, key);
	await mkdir(path.dirname(target), { recursive: true });
	await copyFile(path.join(assets, `${name}.jpg`), target);
	await writeFile(`${target}.type`, 'image/jpeg');
	const isCloseup = name.startsWith('closeup');
	await sql`
		INSERT INTO photos (id, storage_key, content_type, width, height, bytes, uploaded_by)
		VALUES (${id}, ${key}, 'image/jpeg', 1200, ${isCloseup ? 900 : 1600}, 120000, ${uploadedBy})
	`;
	return id;
}

function topoPositions(count: number, x: number, drift: number) {
	// Bolt 1 near the base, anchor near the top, with a natural sideways wander.
	return Array.from({ length: count }, (_, i) => {
		const t = count === 1 ? 0 : i / (count - 1);
		return {
			x: Math.min(0.95, Math.max(0.05, x + drift * t + 0.025 * Math.sin(i * 1.7))),
			y: 0.84 - 0.72 * t
		};
	});
}

async function main() {
	const [{ count }] = await sql`SELECT count(*)::int AS count FROM crags`;
	if (count > 0) {
		if (!process.argv.includes('--force')) {
			console.error('Database already has crags. Re-run with --force to wipe and reseed.');
			process.exitCode = 1;
			return;
		}
		await sql`TRUNCATE bolt_reports, installations, bolts, routes, crags, organizations, photos, sessions, users CASCADE`;
	}

	const password = await hashPassword('hangerlog-demo');
	const users: Record<string, string> = {};
	for (const u of USERS) {
		const [row] = await sql`
			INSERT INTO users (email, display_name, password_hash, role)
			VALUES (${u.email}, ${u.name}, ${password}, ${u.role}) RETURNING id
		`;
		users[u.key] = row.id;
	}

	const [org] = await sql`
		INSERT INTO organizations (slug, name) VALUES ('demo-coalition', 'Hangerlog Demo Coalition') RETURNING id
	`;

	const photoIds = new Map<string, string>();
	const photo = async (name: string, by: string | null) => {
		// Topos are shared between routes on the same wall; report photos are stored per report.
		if (name.startsWith('topo')) {
			if (!photoIds.has(name)) photoIds.set(name, await storePhoto(name, users.rebolter));
			return photoIds.get(name)!;
		}
		return storePhoto(name, by);
	};

	let routeCount = 0;
	let boltCount = 0;
	let reportCount = 0;
	let installCount = 0;

	for (const c of CRAGS) {
		const [crag] = await sql`
			INSERT INTO crags (organization_id, slug, name, region, description, environment, location, default_bolted_year)
			VALUES (${org.id}, ${c.slug}, ${c.name}, ${c.region}, ${c.description}, ${c.environment},
				ST_SetSRID(ST_MakePoint(${c.lng}, ${c.lat}), 4326)::geography, ${c.defaultBoltedYear})
			RETURNING id
		`;
		let order = 0;
		for (const r of c.routes) {
			const slug = r.name
				.toLowerCase()
				.replace(/['’]/g, '')
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-|-$/g, '');
			const topoId = r.topo ? await photo(r.topo.photo, users.rebolter) : null;
			const [route] = await sql`
				INSERT INTO routes (crag_id, slug, name, grade, sector, route_type, length_m, traffic, bolted_year,
					first_ascent, description, location, topo_photo_id, sort_order)
				VALUES (${crag.id}, ${slug}, ${r.name}, ${r.grade}, ${r.sector ?? null}, 'sport', ${r.lengthM ?? null},
					${r.traffic}, ${r.boltedYear ?? null}, ${r.fa ?? null}, ${r.description ?? null},
					ST_SetSRID(ST_MakePoint(${c.lng + r.offset[0]}, ${c.lat + r.offset[1]}), 4326)::geography,
					${topoId}, ${order++})
				RETURNING id
			`;
			routeCount++;
			if (r.bolts === 0) continue;

			const total = r.bolts + 1;
			const positions = r.topo ? topoPositions(total, r.topo.x, r.topo.drift ?? 0) : null;
			const boltIds: Record<string, string> = {};
			for (let i = 1; i <= total; i++) {
				const kind = i === total ? 'anchor' : 'bolt';
				const [b] = await sql`
					INSERT INTO bolts (route_id, position, kind, topo_x, topo_y)
					VALUES (${route.id}, ${i}, ${kind}, ${positions?.[i - 1].x ?? null}, ${positions?.[i - 1].y ?? null})
					RETURNING id
				`;
				boltIds[kind === 'anchor' ? 'anchor' : String(i)] = b.id;
				boltCount++;
			}

			for (const inst of r.installs ?? []) {
				const targets =
					inst.bolts === 'all'
						? [...Array.from({ length: r.bolts }, (_, i) => i + 1), 'anchor' as const]
						: inst.bolts;
				for (const t of targets) {
					const boltId = boltIds[String(t)];
					const isAnchor = t === 'anchor';
					const [row] = await sql`
						INSERT INTO installations (bolt_id, installed_on, installed_by, crew, brand, model, steel_grade, method,
							diameter_mm, is_original, removed_hardware, funding_source, volunteer_hours, cost_cents)
						VALUES (${boltId}, ${inst.date}, ${inst.by ? users[inst.by] : null}, ${inst.crew ?? null},
							${inst.brand ?? null}, ${(isAnchor ? inst.anchorModel : null) ?? inst.model ?? null},
							${inst.steel}, ${inst.method}, ${inst.diameter ?? null}, ${inst.original ?? false},
							${inst.removed ?? null}, ${inst.funding ?? null},
							${inst.hoursPerBolt ? inst.hoursPerBolt * (isAnchor ? 2 : 1) : null},
							${inst.costPerBolt ? inst.costPerBolt * (isAnchor ? 2 : 1) : null})
						RETURNING id
					`;
					installCount++;
					if (!inst.original) {
						// A replacement closes whatever was reported before it.
						await sql`
							INSERT INTO bolt_reports (bolt_id, reporter_name, issue, severity, note, status, observed_on,
								created_at, resolved_at, resolved_by, installation_id, resolution_note)
							SELECT ${boltId}, 'Coalition inspection', 'rust', 2, 'Flagged in the pre-grant hardware survey.',
								'resolved', ${inst.date}::date - 60, ${inst.date}::date - 60, ${inst.date}::date,
								${inst.by ? users[inst.by] : null}, ${row.id}, 'Hardware replaced ' || ${inst.date}
							WHERE ${isAnchor || t === 1}
						`;
					}
				}
			}

			for (const rep of r.reports ?? []) {
				const boltId = boltIds[String(rep.bolt)];
				const photoId = rep.photo ? await photo(rep.photo, null) : null;
				const reporterId = rep.by === 'Casey Climber' ? users.climber : null;
				const inspection = rep.issue === 'ok';
				await sql`
					INSERT INTO bolt_reports (bolt_id, reporter_id, reporter_name, issue, severity, note, photo_id, status,
						observed_on, created_at, resolved_at, resolution_note)
					VALUES (${boltId}, ${reporterId}, ${reporterId ? null : (rep.by ?? null)}, ${rep.issue}, ${rep.severity},
						${rep.note ?? null}, ${photoId},
						${inspection ? 'resolved' : (rep.status ?? 'open')},
						CURRENT_DATE - ${rep.daysAgo}::int, now() - make_interval(days => ${rep.daysAgo}, hours => ${(reportCount * 7) % 11}),
						${inspection ? sql`now() - make_interval(days => ${rep.daysAgo})` : null},
						${inspection ? 'Inspection: no problems found' : null})
				`;
				reportCount++;
			}
		}
	}

	console.log(
		`Seeded ${CRAGS.length} crags, ${routeCount} routes, ${boltCount} bolts, ${installCount} installation records, ${reportCount} reports.`
	);
	console.log(
		'Demo logins (password "hangerlog-demo"): admin@example.org, rebolter@example.org, climber@example.org'
	);
}

main()
	.catch((err) => {
		console.error(err);
		process.exitCode = 1;
	})
	.finally(() => sql.end());
