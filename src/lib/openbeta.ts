// Import routes from OpenBeta (https://openbeta.io), the open climbing route database.
// OpenBeta data is CC0; Hangerlog keeps the OpenBeta UUIDs so re-imports update in place.

import type { RouteType } from './domain.ts';
import { slugify, uniqueSlug } from './slug.ts';

export const OPENBETA_DEFAULT_URL = 'https://api.openbeta.io/';

const CLIMB_FIELDS = `
	uuid
	name
	fa
	length
	boltsCount
	grades { yds french ewbank uiaa }
	type { sport trad tr mixed aid bouldering }
	metadata { lat lng leftRightIndex }
	content { description }
`;

const AREA_FIELDS = `
	uuid
	area_name
	pathTokens
	metadata { lat lng leaf isBoulder }
	content { description }
	climbs { ${CLIMB_FIELDS} }
`;

/** Area plus three levels of children: enough for crag → sector → wall. */
export const OPENBETA_AREA_QUERY = `
query HangerlogArea($uuid: ID) {
	area(uuid: $uuid) {
		${AREA_FIELDS}
		children {
			${AREA_FIELDS}
			children {
				${AREA_FIELDS}
				children { ${AREA_FIELDS} }
			}
		}
	}
}`;

export interface OBClimb {
	uuid: string;
	name: string;
	fa?: string | null;
	length?: number | null;
	boltsCount?: number | null;
	grades?: {
		yds?: string | null;
		french?: string | null;
		ewbank?: string | null;
		uiaa?: string | null;
	} | null;
	type?: Partial<
		Record<'sport' | 'trad' | 'tr' | 'mixed' | 'aid' | 'bouldering', boolean | null>
	> | null;
	metadata?: { lat?: number | null; lng?: number | null; leftRightIndex?: number | null } | null;
	content?: { description?: string | null } | null;
}

export interface OBArea {
	uuid: string;
	area_name: string;
	pathTokens?: string[] | null;
	metadata?: {
		lat?: number | null;
		lng?: number | null;
		leaf?: boolean | null;
		isBoulder?: boolean | null;
	} | null;
	content?: { description?: string | null } | null;
	climbs?: OBClimb[] | null;
	children?: OBArea[] | null;
}

export interface ImportRoute {
	openbetaUuid: string;
	name: string;
	slug: string;
	grade: string | null;
	sector: string | null;
	routeType: RouteType;
	lengthM: number | null;
	firstAscent: string | null;
	description: string | null;
	lat: number | null;
	lng: number | null;
	/** Lead bolts below the anchor. Null when OpenBeta does not know. */
	boltCount: number | null;
	sortOrder: number;
}

export interface ImportPlan {
	crag: {
		openbetaUuid: string;
		name: string;
		slug: string;
		region: string | null;
		description: string | null;
		lat: number | null;
		lng: number | null;
	};
	routes: ImportRoute[];
	skipped: { name: string; reason: string }[];
}

export interface PlanOptions {
	/** Also import trad routes that have at least one bolt (mixed protection). */
	includeTradWithBolts?: boolean;
}

function routeType(c: OBClimb): RouteType | null {
	const t = c.type ?? {};
	if (t.bouldering) return null;
	if (t.mixed) return 'mixed';
	if (t.sport && t.trad) return 'mixed';
	if (t.sport) return 'sport';
	if (t.trad) return 'trad';
	if (t.tr) return 'top-rope';
	return null;
}

function grade(c: OBClimb): string | null {
	const g = c.grades ?? {};
	return g.yds || g.french || g.ewbank || g.uiaa || null;
}

function validCoord(lat: unknown, lng: unknown): lat is number {
	return (
		typeof lat === 'number' &&
		typeof lng === 'number' &&
		Number.isFinite(lat) &&
		Number.isFinite(lng) &&
		Math.abs(lat) <= 90 &&
		Math.abs(lng) <= 180 &&
		!(lat === 0 && lng === 0)
	);
}

function clean(text: string | null | undefined): string | null {
	const t = (text ?? '').trim();
	return t.length ? t : null;
}

/** Flattens an OpenBeta area tree into one crag with sector names taken from sub-areas. */
export function planImport(root: OBArea, options: PlanOptions = {}): ImportPlan {
	const routes: ImportRoute[] = [];
	const skipped: ImportPlan['skipped'] = [];
	const taken = new Set<string>();
	let order = 0;

	const visit = (area: OBArea, sectorPath: string[]) => {
		const climbs = [...(area.climbs ?? [])].sort(
			(a, b) => (a.metadata?.leftRightIndex ?? 1e9) - (b.metadata?.leftRightIndex ?? 1e9)
		);
		for (const c of climbs) {
			const type = routeType(c);
			const bolts = typeof c.boltsCount === 'number' && c.boltsCount > 0 ? c.boltsCount : null;
			if (type === null) {
				skipped.push({ name: c.name, reason: 'boulder or unknown type' });
				continue;
			}
			if (type === 'trad' && !(options.includeTradWithBolts && bolts)) {
				skipped.push({ name: c.name, reason: 'trad route' });
				continue;
			}
			if (type === 'top-rope' && !bolts) {
				skipped.push({ name: c.name, reason: 'top-rope without fixed hardware' });
				continue;
			}
			const slug = uniqueSlug(slugify(c.name || 'route'), taken);
			taken.add(slug);
			const lat = c.metadata?.lat;
			const lng = c.metadata?.lng;
			routes.push({
				openbetaUuid: c.uuid,
				name: c.name?.trim() || 'Unnamed route',
				slug,
				grade: grade(c),
				sector: sectorPath.length ? sectorPath.join(' › ') : null,
				routeType: type,
				lengthM:
					typeof c.length === 'number' && c.length > 0 ? Math.round(c.length * 10) / 10 : null,
				firstAscent: clean(c.fa),
				description: clean(c.content?.description),
				lat: validCoord(lat, lng) ? lat : null,
				lng: validCoord(lat, lng) ? (lng as number) : null,
				boltCount: bolts,
				sortOrder: order++
			});
		}
		for (const child of area.children ?? []) visit(child, [...sectorPath, child.area_name.trim()]);
	};
	visit(root, []);

	const tokens = root.pathTokens ?? [];
	const region =
		tokens.length > 1 ? tokens.slice(Math.max(0, tokens.length - 3), -1).join(', ') : null;
	const lat = root.metadata?.lat;
	const lng = root.metadata?.lng;
	return {
		crag: {
			openbetaUuid: root.uuid,
			name: root.area_name.trim(),
			slug: slugify(root.area_name),
			region: region || null,
			description: clean(root.content?.description),
			lat: validCoord(lat, lng) ? lat : null,
			lng: validCoord(lat, lng) ? (lng as number) : null
		},
		routes,
		skipped
	};
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Accepts a bare UUID or an openbeta.io area URL. */
export function parseAreaId(input: string): string | null {
	const m = input.trim().match(UUID_RE);
	return m ? m[0].toLowerCase() : null;
}

export async function fetchArea(
	uuid: string,
	options: { endpoint?: string; fetch?: typeof fetch } = {}
): Promise<OBArea> {
	const doFetch = options.fetch ?? fetch;
	const res = await doFetch(options.endpoint ?? OPENBETA_DEFAULT_URL, {
		method: 'POST',
		headers: { 'content-type': 'application/json', accept: 'application/json' },
		body: JSON.stringify({ query: OPENBETA_AREA_QUERY, variables: { uuid } })
	});
	if (!res.ok) throw new Error(`OpenBeta responded ${res.status} ${res.statusText}`);
	const body = (await res.json()) as {
		data?: { area?: OBArea | null };
		errors?: { message: string }[];
	};
	if (body.errors?.length)
		throw new Error(`OpenBeta error: ${body.errors.map((e) => e.message).join('; ')}`);
	if (!body.data?.area) throw new Error(`OpenBeta area ${uuid} not found`);
	return body.data.area;
}

/** Accepts either a raw GraphQL response ({ data: { area } }) or the area object itself. */
export function areaFromJson(json: unknown): OBArea {
	const obj = json as { data?: { area?: OBArea }; area?: OBArea } & Partial<OBArea>;
	const area =
		obj?.data?.area ?? obj?.area ?? (obj?.uuid && obj?.area_name ? (obj as OBArea) : null);
	if (!area) throw new Error('JSON does not contain an OpenBeta area');
	return area;
}
