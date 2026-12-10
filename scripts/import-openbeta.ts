#!/usr/bin/env node
// Import a crag from OpenBeta into Hangerlog.
//
//   node scripts/import-openbeta.ts <area-uuid-or-url> [options]
//   node scripts/import-openbeta.ts --file saved-area.json [options]
//
// Options:
//   --environment inland|humid|coastal|desert|alpine   climate, drives corrosion life (default inland)
//   --bolted-year 1992                                 typical bolting year for routes with no history
//   --include-trad                                     also import trad routes that have bolts
//   --dry-run                                          print the plan without writing

import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import postgres from 'postgres';
import {
	areaFromJson,
	fetchArea,
	parseAreaId,
	planImport,
	type OBArea
} from '../src/lib/openbeta.ts';
import { applyImport } from '../src/lib/server/importer.ts';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		file: { type: 'string' },
		environment: { type: 'string', default: 'inland' },
		'bolted-year': { type: 'string' },
		'include-trad': { type: 'boolean', default: false },
		'dry-run': { type: 'boolean', default: false },
		endpoint: { type: 'string' }
	}
});

async function loadArea(): Promise<OBArea> {
	if (values.file) return areaFromJson(JSON.parse(await readFile(values.file, 'utf8')));
	const id = parseAreaId(positionals[0] ?? '');
	if (!id) throw new Error('Pass an OpenBeta area UUID or URL, or --file <saved.json>');
	return fetchArea(id, { endpoint: values.endpoint ?? process.env.OPENBETA_API_URL });
}

const plan = planImport(await loadArea(), { includeTradWithBolts: values['include-trad'] });
console.log(
	`${plan.crag.name}: ${plan.routes.length} routes to import, ${plan.skipped.length} skipped`
);
for (const r of plan.routes) {
	console.log(
		`  ${r.name.padEnd(36)} ${String(r.grade ?? '').padEnd(8)} ${r.boltCount ?? '?'} bolts  ${r.sector ?? ''}`
	);
}

if (!values['dry-run']) {
	if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
	const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
	try {
		const result = await applyImport(sql, plan, {
			environment: values.environment,
			defaultBoltedYear: values['bolted-year'] ? Number(values['bolted-year']) : null
		});
		console.log(
			`${result.cragCreated ? 'Created' : 'Updated'} /crags/${result.cragSlug}: ${result.routesCreated} new routes, ` +
				`${result.routesUpdated} updated, ${result.boltsCreated} bolts, ${result.routesWithoutBoltCount} routes need bolts mapped`
		);
	} finally {
		await sql.end();
	}
}
