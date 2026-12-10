type Cell = string | number | boolean | null | undefined | Date;

function escapeCell(value: Cell): string {
	if (value === null || value === undefined) return '';
	let s = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
	// Neutralise spreadsheet formula injection.
	if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
	return s;
}

export function toCsv(header: string[], rows: Cell[][]): string {
	return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}
