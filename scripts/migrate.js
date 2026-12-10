#!/usr/bin/env node
// Applies SQL files in ./migrations in lexical order, once each.
// Usage: node scripts/migrate.js [--reset]
//   --reset  drops every table in the public schema first (development only)

import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import postgres from 'postgres';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDir = path.join(root, 'migrations');

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL is not set');
	process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });

async function main() {
	if (process.argv.includes('--reset')) {
		if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
			throw new Error('Refusing to reset a production database without --force');
		}
		console.log('Resetting public schema');
		await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
	}

	await sql`
		CREATE TABLE IF NOT EXISTS schema_migrations (
			version text PRIMARY KEY,
			applied_at timestamptz NOT NULL DEFAULT now()
		)
	`;

	const applied = new Set((await sql`SELECT version FROM schema_migrations`).map((r) => r.version));
	const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();

	let count = 0;
	for (const file of files) {
		if (applied.has(file)) continue;
		const body = await readFile(path.join(migrationsDir, file), 'utf8');
		await sql.begin(async (tx) => {
			await tx.unsafe(body);
			await tx`INSERT INTO schema_migrations (version) VALUES (${file})`;
		});
		console.log(`applied ${file}`);
		count++;
	}
	console.log(count === 0 ? 'Database is up to date' : `Applied ${count} migration(s)`);
}

main()
	.catch((err) => {
		console.error(err);
		process.exitCode = 1;
	})
	.finally(() => sql.end());
