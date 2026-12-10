// Fixed-window in-memory rate limiter. Good enough for a single app instance;
// put a proxy limit in front if you scale out.

const windows = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
	const now = Date.now();
	const w = windows.get(key);
	if (!w || w.resetAt <= now) {
		windows.set(key, { count: 1, resetAt: now + windowMs });
		if (windows.size > 10_000) {
			for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
		}
		return true;
	}
	w.count++;
	return w.count <= limit;
}
