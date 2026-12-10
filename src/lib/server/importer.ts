// Writes an OpenBeta import plan into the database. Re-running an import updates names,
// grades and coordinates in place (matched by OpenBeta UUID) and never touches bolt history.
// Uses relative imports only so the CLI (scripts/import-openbeta.ts) can run it with plain Node.

import type postgres from 'postgres';
import type { ImportPlan } from '../openbeta.ts';
import { slugify, uniqueSlug } from '../slug.ts';

export interface ImportResult {
	cragSlug: string;
	cragCreated: boolean;
	routesCreated: number;
	routesUpdated: number;
	boltsCreated: number;
	routesWithoutBoltCount: number;
	skipped: number;
}

export interface ImportOptions {
	organizationId?: string | null;
	environment?: string;
	defaultBoltedYear?: number | null;
}

export async function applyImport(
	sql: postgres.Sql,
	plan: ImportPlan,
	options: ImportOptions = {}
): Promise<ImportResult> {
	return sql.begin(async (tx) => {
		const point = (lng: number | null, lat: number | null) =>
			lng === null || lat === null
				? null
				: tx`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

		let [crag] = await tx<{ id: string; slug: string }[]>`
			SELECT id, slug FROM crags WHERE openbeta_uuid = ${plan.crag.openbetaUuid}
		`;
		let cragCreated = false;
		if (crag) {
			await tx`
				UPDATE crags SET name = ${plan.crag.name},
					region = COALESCE(${plan.crag.region}, region),
					description = COALESCE(description, ${plan.crag.description}),
					location = COALESCE(${point(plan.crag.lng, plan.crag.lat)}, location),
					updated_at = now()
				WHERE id = ${crag.id}
			`;
		} else {
			const taken = new Set((await tx`SELECT slug FROM crags`).map((r) => r.slug as string));
			const slug = uniqueSlug(plan.crag.slug, taken);
			[crag] = await tx<{ id: string; slug: string }[]>`
				INSERT INTO crags (slug, name, region, description, location, openbeta_uuid,
					organization_id, environment, default_bolted_year)
				VALUES (${slug}, ${plan.crag.name}, ${plan.crag.region}, ${plan.crag.description},
					${point(plan.crag.lng, plan.crag.lat)}, ${plan.crag.openbetaUuid},
					${options.organizationId ?? null}, ${options.environment ?? 'inland'},
					${options.defaultBoltedYear ?? null})
				RETURNING id, slug
			`;
			cragCreated = true;
		}

		const existing = await tx<{ id: string; slug: string; openbeta_uuid: string | null }[]>`
			SELECT id, slug, openbeta_uuid FROM routes WHERE crag_id = ${crag.id}
		`;
		const byUuid = new Map(
			existing.filter((r) => r.openbeta_uuid).map((r) => [r.openbeta_uuid!, r])
		);
		const taken = new Set(existing.map((r) => r.slug));

		let routesCreated = 0;
		let routesUpdated = 0;
		let boltsCreated = 0;
		let routesWithoutBoltCount = 0;

		for (const r of plan.routes) {
			const found = byUuid.get(r.openbetaUuid);
			if (found) {
				await tx`
					UPDATE routes SET name = ${r.name}, grade = ${r.grade}, sector = ${r.sector},
						route_type = ${r.routeType}, length_m = COALESCE(${r.lengthM}, length_m),
						first_ascent = COALESCE(${r.firstAscent}, first_ascent),
						description = COALESCE(description, ${r.description}),
						location = COALESCE(${point(r.lng, r.lat)}, location),
						sort_order = ${r.sortOrder}, updated_at = now()
					WHERE id = ${found.id}
				`;
				routesUpdated++;
				continue;
			}
			const slug = uniqueSlug(slugify(r.slug), taken);
			taken.add(slug);
			const [route] = await tx<{ id: string }[]>`
				INSERT INTO routes (crag_id, slug, name, grade, sector, route_type, length_m, first_ascent,
					description, location, openbeta_uuid, sort_order)
				VALUES (${crag.id}, ${slug}, ${r.name}, ${r.grade}, ${r.sector}, ${r.routeType}, ${r.lengthM},
					${r.firstAscent}, ${r.description}, ${point(r.lng, r.lat)}, ${r.openbetaUuid}, ${r.sortOrder})
				RETURNING id
			`;
			routesCreated++;
			if (r.boltCount === null) {
				routesWithoutBoltCount++;
				continue;
			}
			for (let i = 1; i <= r.boltCount; i++) {
				await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${route.id}, ${i}, 'bolt')`;
			}
			await tx`INSERT INTO bolts (route_id, position, kind) VALUES (${route.id}, ${r.boltCount + 1}, 'anchor')`;
			boltsCreated += r.boltCount + 1;
		}

		return {
			cragSlug: crag.slug,
			cragCreated,
			routesCreated,
			routesUpdated,
			boltsCreated,
			routesWithoutBoltCount,
			skipped: plan.skipped.length
		};
	});
}
