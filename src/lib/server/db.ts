import postgres from 'postgres';
import { env } from '$env/dynamic/private';

let client: postgres.Sql | null = null;

/** Lazily connects so that `vite build` does not need a database. */
export function db(): postgres.Sql {
	if (!client) {
		const url = env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not set');
		client = postgres(url, {
			max: Number(env.DATABASE_POOL_SIZE ?? 10),
			onnotice: () => {},
			transform: { undefined: null }
		});
	}
	return client;
}

export type Sql = postgres.Sql;
