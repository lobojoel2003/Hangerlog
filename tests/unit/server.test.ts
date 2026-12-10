import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/lib/server/password';
import { FormError, cents, date, num, oneOf, str, uuid } from '../../src/lib/server/form';
import { safeNext } from '../../src/lib/server/redirect';
import { rateLimit } from '../../src/lib/server/ratelimit';
import { sniffImageType } from '../../src/lib/server/storage';

describe('passwords', () => {
	it('hashes with scrypt and verifies', async () => {
		const hash = await hashPassword('correct horse battery');
		expect(hash.startsWith('scrypt$')).toBe(true);
		expect(await verifyPassword('correct horse battery', hash)).toBe(true);
		expect(await verifyPassword('wrong horse battery', hash)).toBe(false);
		expect(await verifyPassword('x', 'garbage')).toBe(false);
	});

	it('salts every hash', async () => {
		expect(await hashPassword('same password')).not.toBe(await hashPassword('same password'));
	});
});

describe('form helpers', () => {
	const fd = (entries: Record<string, string>) => {
		const f = new FormData();
		for (const [k, v] of Object.entries(entries)) f.set(k, v);
		return f;
	};

	it('trims strings and enforces length', () => {
		expect(str(fd({ a: '  hi  ' }), 'a')).toBe('hi');
		expect(str(fd({ a: '   ' }), 'a')).toBeNull();
		expect(() => str(fd({ a: 'toolong' }), 'a', 3)).toThrow(FormError);
	});

	it('parses numbers with bounds', () => {
		expect(num(fd({ n: '12.5' }), 'n')).toBe(12.5);
		expect(num(fd({}), 'n')).toBeNull();
		expect(() => num(fd({ n: 'abc' }), 'n')).toThrow('must be a number');
		expect(() => num(fd({ n: '1.5' }), 'n', { int: true })).toThrow('whole number');
		expect(() => num(fd({ n: '0' }), 'n', { min: 1 })).toThrow('at least 1');
	});

	it('validates enums, dates, uuids and money', () => {
		expect(oneOf(fd({ s: 'b' }), 's', ['a', 'b'] as const)).toBe('b');
		expect(oneOf(fd({ s: 'z' }), 's', ['a', 'b'] as const, 'a')).toBe('a');
		expect(() => oneOf(fd({ s: 'z' }), 's', ['a', 'b'] as const)).toThrow();
		expect(date(fd({ d: '2026-02-03' }), 'd')).toBe('2026-02-03');
		expect(() => date(fd({ d: '03/02/2026' }), 'd')).toThrow();
		expect(uuid(fd({ u: 'A1111111-1111-4111-8111-111111111111' }), 'u')).toBe(
			'a1111111-1111-4111-8111-111111111111'
		);
		expect(() => uuid(fd({ u: 'nope' }), 'u')).toThrow();
		expect(cents(fd({ c: '$1,234.56' }), 'c')).toBe(123456);
		expect(() => cents(fd({ c: '-3' }), 'c')).toThrow();
	});
});

describe('safeNext', () => {
	it('only allows same-site paths', () => {
		expect(safeNext('/crags/x')).toBe('/crags/x');
		expect(safeNext('https://evil.example')).toBe('/');
		expect(safeNext('//evil.example')).toBe('/');
		expect(safeNext('/\\evil.example')).toBe('/');
		expect(safeNext(null, '/home')).toBe('/home');
	});
});

describe('rateLimit', () => {
	it('allows up to the limit per window', () => {
		const key = `test-${Math.random()}`;
		expect(rateLimit(key, 2, 60_000)).toBe(true);
		expect(rateLimit(key, 2, 60_000)).toBe(true);
		expect(rateLimit(key, 2, 60_000)).toBe(false);
	});
});

describe('sniffImageType', () => {
	it('recognises JPEG, PNG and WebP by magic bytes', () => {
		expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
		expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png');
		expect(
			sniffImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))
		).toBe('image/webp');
		expect(sniffImageType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
	});
});
