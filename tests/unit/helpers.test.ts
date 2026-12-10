import { describe, expect, it } from 'vitest';
import { toCsv } from '../../src/lib/csv';
import { slugify, uniqueSlug } from '../../src/lib/slug';
import {
	bboxAround,
	bboxOf,
	fillTemplate,
	latToTileY,
	lonToTileX,
	tilesForBBox
} from '../../src/lib/tiles';
import { boltLabel, can, ISSUE_INFO, ISSUES, isRole } from '../../src/lib/domain';
import { plural, timeAgo } from '../../src/lib/format';

describe('slugify', () => {
	it('makes readable ASCII slugs', () => {
		expect(slugify('Spinner’s End')).toBe('spinners-end');
		expect(slugify('Über Crack  (5.10b)')).toBe('uber-crack-5-10b');
		expect(slugify('!!!')).toBe('untitled');
		expect(slugify('a'.repeat(100)).length).toBe(60);
	});

	it('avoids taken and reserved slugs', () => {
		expect(uniqueSlug('arete', new Set())).toBe('arete');
		expect(uniqueSlug('arete', new Set(['arete', 'arete-2']))).toBe('arete-3');
		expect(uniqueSlug('new', new Set())).toBe('new-2');
		expect(uniqueSlug('edit', new Set())).toBe('edit-2');
	});
});

describe('toCsv', () => {
	it('quotes and escapes cells', () => {
		expect(toCsv(['a', 'b'], [['x,y', 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""\r\n');
	});

	it('neutralises spreadsheet formulas', () => {
		expect(toCsv(['a'], [['=HYPERLINK("x")']])).toBe('a\r\n"\'=HYPERLINK(""x"")"\r\n');
		expect(toCsv(['a'], [['-5']])).toBe("a\r\n'-5\r\n");
	});

	it('writes empty cells for null and dates as ISO days', () => {
		expect(toCsv(['a', 'b', 'c'], [[null, undefined, new Date('2026-01-02T10:00:00Z')]])).toBe(
			'a,b,c\r\n,,2026-01-02\r\n'
		);
	});
});

describe('tiles', () => {
	it('converts coordinates to tile indices', () => {
		expect(lonToTileX(-180, 1)).toBe(0);
		expect(lonToTileX(179.9, 1)).toBe(1);
		expect(latToTileY(85, 1)).toBe(0);
		expect(latToTileY(-85, 1)).toBe(1);
		// Seattle-ish at z10
		expect(lonToTileX(-122.33, 10)).toBe(164);
		expect(latToTileY(47.6, 10)).toBe(357);
	});

	it('enumerates every tile in a box across zooms', () => {
		const tiles = tilesForBBox([-122.4, 47.5, -122.3, 47.6], 10, 12);
		expect(tiles.filter((t) => t.z === 10).length).toBeGreaterThanOrEqual(1);
		expect(tiles.every((t) => t.z >= 10 && t.z <= 12)).toBe(true);
		const z12 = tiles.filter((t) => t.z === 12);
		expect(new Set(z12.map((t) => `${t.x}/${t.y}`)).size).toBe(z12.length);
	});

	it('builds boxes around points', () => {
		const [w, s, e, n] = bboxAround(0, 0, 111.32);
		expect(e - w).toBeCloseTo(2, 3);
		expect(n - s).toBeCloseTo(2, 3);
		expect(bboxOf([])).toBeNull();
		const box = bboxOf(
			[
				[-121, 47],
				[-120, 48]
			],
			0
		)!;
		expect(box[0]).toBeCloseTo(-121);
		expect(box[3]).toBeCloseTo(48);
	});

	it('fills URL templates', () => {
		expect(fillTemplate('https://t/{z}/{x}/{y}.pbf', { z: 3, x: 1, y: 2 })).toBe(
			'https://t/3/1/2.pbf'
		);
	});
});

describe('roles', () => {
	it('grants actions by rank', () => {
		expect(can('climber', 'report')).toBe(true);
		expect(can('climber', 'log-installation')).toBe(false);
		expect(can('rebolter', 'log-installation')).toBe(true);
		expect(can('rebolter', 'view-grant-report')).toBe(false);
		expect(can('steward', 'manage-crags')).toBe(true);
		expect(can('steward', 'manage-users')).toBe(false);
		expect(can('admin', 'manage-users')).toBe(true);
		expect(can(null, 'report')).toBe(false);
		expect(isRole('admin')).toBe(true);
		expect(isRole('root')).toBe(false);
	});
});

describe('domain labels', () => {
	it('has info for every issue', () => {
		for (const i of ISSUES) expect(ISSUE_INFO[i].label).toBeTruthy();
		expect(boltLabel({ kind: 'anchor', position: 9 })).toBe('Anchor');
		expect(boltLabel({ kind: 'bolt', position: 3 })).toBe('Bolt 3');
		expect(boltLabel({ kind: 'bolt', position: 3, label: 'Lower-off' })).toBe('Lower-off');
	});
});

describe('format', () => {
	it('pluralises and describes time', () => {
		expect(plural(1, 'route')).toBe('1 route');
		expect(plural(1200, 'bolt')).toBe('1,200 bolts');
		const now = Date.parse('2026-06-10T12:00:00Z');
		expect(timeAgo('2026-06-10T11:59:30Z', now)).toBe('just now');
		expect(timeAgo('2026-06-10T09:00:00Z', now)).toBe('3 h ago');
		expect(timeAgo('2026-06-08T12:00:00Z', now)).toBe('2 days ago');
	});
});
