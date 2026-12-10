#!/usr/bin/env node
// Create or update an account from the command line, e.g. the first admin of a new install.
//
//   node scripts/create-user.ts --email you@example.org --name "Your Name" --role admin
//
// The password is read from HANGERLOG_PASSWORD or prompted for on the terminal.

import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import postgres from 'postgres';
import { hashPassword, PASSWORD_MIN_LENGTH } from '../src/lib/server/password.ts';

const ROLES = ['climber', 'rebolter', 'steward', 'admin'];
const { values } = parseArgs({
	options: {
		email: { type: 'string' },
		name: { type: 'string' },
		role: { type: 'string', default: 'climber' }
	}
});

if (!values.email || !values.name) throw new Error('--email and --name are required');
if (!ROLES.includes(values.role!)) throw new Error(`--role must be one of ${ROLES.join(', ')}`);
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

let password = process.env.HANGERLOG_PASSWORD ?? '';
if (!password) {
	const rl = createInterface({ input: process.stdin, output: process.stdout });
	password = await rl.question('Password: ');
	rl.close();
}
if (password.length < PASSWORD_MIN_LENGTH)
	throw new Error(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
try {
	const hash = await hashPassword(password);
	const email = values.email.trim().toLowerCase();
	const [existing] = await sql`SELECT id FROM users WHERE lower(email) = ${email}`;
	if (existing) {
		await sql`UPDATE users SET display_name = ${values.name}, role = ${values.role!}, password_hash = ${hash} WHERE id = ${existing.id}`;
		console.log(`Updated ${email} (${values.role})`);
	} else {
		await sql`INSERT INTO users (email, display_name, password_hash, role) VALUES (${email}, ${values.name}, ${hash}, ${values.role!})`;
		console.log(`Created ${email} (${values.role})`);
	}
} finally {
	await sql.end();
}
