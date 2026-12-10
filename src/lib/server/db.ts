import postgres from 'postgres';
import { DATABASE_POOL_SIZE, DATABASE_URL } from '$app/env/private';

let client: postgres.Sql | null = null;

/** Lazily connects so that `vite build` does not need a database. */
export function db(): postgres.Sql {
	if (!client) {
		if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');
		client = postgres(DATABASE_URL, {
			max: DATABASE_POOL_SIZE,
			onnotice: () => {},
			transform: { undefined: null }
		});
	}
	return client;
}

export type Sql = postgres.Sql;
