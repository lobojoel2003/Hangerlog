export function formatDate(
	iso: string | null | undefined,
	opts: Intl.DateTimeFormatOptions = {}
): string {
	if (!iso) return '—';
	const d = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
	return d.toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		...opts
	});
}

export function timeAgo(iso: string, now = Date.now()): string {
	const s = Math.round((now - new Date(iso).getTime()) / 1000);
	if (s < 60) return 'just now';
	const m = Math.round(s / 60);
	if (m < 60) return `${m} min ago`;
	const h = Math.round(m / 60);
	if (h < 24) return `${h} h ago`;
	const d = Math.round(h / 24);
	if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
	return formatDate(iso);
}

export function plural(n: number, word: string, pluralWord = `${word}s`) {
	return `${n.toLocaleString('en-US')} ${n === 1 ? word : pluralWord}`;
}

export function todayIso(): string {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
