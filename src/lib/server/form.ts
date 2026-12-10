// Small helpers for reading FormData safely.

export class FormError extends Error {
	constructor(
		message: string,
		public field?: string
	) {
		super(message);
	}
}

export function str(form: FormData, name: string, max = 2000): string | null {
	const v = form.get(name);
	if (typeof v !== 'string') return null;
	const t = v.trim();
	if (!t) return null;
	if (t.length > max) throw new FormError(`${name} is too long (max ${max} characters)`, name);
	return t;
}

export function required(form: FormData, name: string, max = 2000): string {
	const v = str(form, name, max);
	if (v === null) throw new FormError(`${name} is required`, name);
	return v;
}

export function num(
	form: FormData,
	name: string,
	opts: { min?: number; max?: number; int?: boolean } = {}
): number | null {
	const v = str(form, name, 50);
	if (v === null) return null;
	const n = Number(v);
	if (!Number.isFinite(n)) throw new FormError(`${name} must be a number`, name);
	if (opts.int && !Number.isInteger(n)) throw new FormError(`${name} must be a whole number`, name);
	if (opts.min !== undefined && n < opts.min)
		throw new FormError(`${name} must be at least ${opts.min}`, name);
	if (opts.max !== undefined && n > opts.max)
		throw new FormError(`${name} must be at most ${opts.max}`, name);
	return n;
}

export function oneOf<T extends string>(
	form: FormData,
	name: string,
	values: readonly T[],
	fallback?: T
): T {
	const v = form.get(name);
	if (typeof v === 'string' && (values as readonly string[]).includes(v)) return v as T;
	if (fallback !== undefined) return fallback;
	throw new FormError(`${name} must be one of: ${values.join(', ')}`, name);
}

export function bool(form: FormData, name: string): boolean {
	const v = form.get(name);
	return v === 'on' || v === 'true' || v === '1';
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function date(form: FormData, name: string): string | null {
	const v = str(form, name, 20);
	if (v === null) return null;
	if (!DATE_RE.test(v) || Number.isNaN(Date.parse(v)))
		throw new FormError(`${name} must be a date`, name);
	return v;
}

export function file(form: FormData, name: string): File | null {
	const v = form.get(name);
	return v instanceof File && v.size > 0 ? v : null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(form: FormData, name: string): string | null {
	const v = str(form, name, 64);
	if (v === null) return null;
	if (!UUID_RE.test(v)) throw new FormError(`${name} is not a valid id`, name);
	return v.toLowerCase();
}

export function isUuid(v: string): boolean {
	return UUID_RE.test(v);
}

/** Parses "12.50" or "$1,234" into cents. */
export function cents(form: FormData, name: string): number | null {
	const v = str(form, name, 30);
	if (v === null) return null;
	const n = Number(v.replace(/[$,\s]/g, ''));
	if (!Number.isFinite(n) || n < 0)
		throw new FormError(`${name} must be an amount in dollars`, name);
	return Math.round(n * 100);
}
