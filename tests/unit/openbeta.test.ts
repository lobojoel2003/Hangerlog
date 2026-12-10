import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
	areaFromJson,
	fetchArea,
	OPENBETA_AREA_QUERY,
	parseAreaId,
	planImport
} from '../../src/lib/openbeta';

const fixture = JSON.parse(
	readFileSync(new URL('../fixtures/openbeta-area.json', import.meta.url), 'utf8')
);

describe('parseAreaId', () => {
	it('accepts bare UUIDs and URLs', () => {
		expect(parseAreaId('0B4A2F4E-6F0C-4D2E-9B8A-1C2D3E4F5A6B')).toBe(
			'0b4a2f4e-6f0c-4d2e-9b8a-1c2d3e4f5a6b'
		);
		expect(
			parseAreaId('https://openbeta.io/area/0b4a2f4e-6f0c-4d2e-9b8a-1c2d3e4f5a6b/fixture-bluffs')
		).toBe('0b4a2f4e-6f0c-4d2e-9b8a-1c2d3e4f5a6b');
		expect(parseAreaId('not an id')).toBeNull();
	});
});

describe('areaFromJson', () => {
	it('unwraps GraphQL responses and bare areas', () => {
		expect(areaFromJson(fixture).area_name).toBe('Fixture Bluffs');
		expect(areaFromJson(fixture.data.area).area_name).toBe('Fixture Bluffs');
		expect(areaFromJson({ area: fixture.data.area }).area_name).toBe('Fixture Bluffs');
		expect(() => areaFromJson({ nope: true })).toThrow();
	});
});

describe('planImport', () => {
	const plan = planImport(areaFromJson(fixture));

	it('builds the crag from the root area', () => {
		expect(plan.crag).toMatchObject({
			name: 'Fixture Bluffs',
			slug: 'fixture-bluffs',
			region: 'Washington, Fixture County',
			lat: 47.1234,
			lng: -121.5678
		});
	});

	it('imports sport routes, skips trad and boulders', () => {
		expect(plan.routes.map((r) => r.name)).toEqual([
			'Corner Pocket',
			'Second Bolt Blues',
			'Second Bolt Blues'
		]);
		expect(plan.skipped.map((s) => s.name).sort()).toEqual([
			'Bolted Crack',
			'Gear Fest',
			'Sit Start'
		]);
	});

	it('orders by left-right index and keeps sector paths', () => {
		expect(plan.routes[0].sector).toBe('Left Wall');
		expect(plan.routes[2].sector).toBe('Right Wall › Upper Tier');
	});

	it('makes slugs unique within the crag', () => {
		expect(plan.routes.map((r) => r.slug)).toEqual([
			'corner-pocket',
			'second-bolt-blues',
			'second-bolt-blues-2'
		]);
	});

	it('keeps bolt counts and treats zero or missing as unknown', () => {
		expect(plan.routes[1].boltCount).toBe(8);
		expect(plan.routes[0].boltCount).toBeNull();
	});

	it('drops 0,0 coordinates and falls back to other grade systems', () => {
		expect(plan.routes[0].lat).toBeNull();
		expect(plan.routes[0].grade).toBe('6b');
		expect(plan.routes[0].lengthM).toBeNull();
		expect(plan.routes[0].firstAscent).toBeNull();
	});

	it('optionally includes trad routes that have bolts', () => {
		const withTrad = planImport(areaFromJson(fixture), { includeTradWithBolts: true });
		expect(withTrad.routes.find((r) => r.name === 'Bolted Crack')?.routeType).toBe('trad');
		expect(withTrad.routes.find((r) => r.name === 'Gear Fest')).toBeUndefined();
	});
});

describe('fetchArea', () => {
	it('posts the GraphQL query and returns the area', async () => {
		const fake = vi.fn(async () => new Response(JSON.stringify(fixture), { status: 200 }));
		const area = await fetchArea('0b4a2f4e-6f0c-4d2e-9b8a-1c2d3e4f5a6b', {
			fetch: fake,
			endpoint: 'https://example.test/'
		});
		expect(area.area_name).toBe('Fixture Bluffs');
		const [url, init] = fake.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('https://example.test/');
		expect(JSON.parse(String(init.body))).toMatchObject({
			query: OPENBETA_AREA_QUERY,
			variables: { uuid: '0b4a2f4e-6f0c-4d2e-9b8a-1c2d3e4f5a6b' }
		});
	});

	it('surfaces GraphQL errors and missing areas', async () => {
		const errors = vi.fn(
			async () => new Response(JSON.stringify({ errors: [{ message: 'boom' }] }))
		);
		await expect(fetchArea('x', { fetch: errors })).rejects.toThrow('boom');
		const missing = vi.fn(async () => new Response(JSON.stringify({ data: { area: null } })));
		await expect(fetchArea('x', { fetch: missing })).rejects.toThrow('not found');
		const down = vi.fn(async () => new Response('', { status: 502, statusText: 'Bad Gateway' }));
		await expect(fetchArea('x', { fetch: down })).rejects.toThrow('502');
	});
});
