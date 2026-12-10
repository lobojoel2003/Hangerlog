// Runtime configuration. SvelteKit reads these when the server starts and exposes them as
// `$app/env/private` (server only) and `$app/env/public` (also sent to the browser).
// See .env.example and the README's configuration table for what each one does.

import { defineEnvVars } from '@sveltejs/kit/env';

/** Unset and empty both mean "not configured". */
const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Postgres connection string. The database needs the PostGIS extension.',
		// Optional at startup so `vite build` and prerendering work without a database;
		// the first query fails with a clear error if it is missing.
		schema: optional
	},
	DATABASE_POOL_SIZE: {
		description: 'Postgres connection pool size.',
		schema: (value) => {
			if (!value) return 10;
			const size = Number(value);
			if (!Number.isInteger(size) || size < 1)
				throw new Error('DATABASE_POOL_SIZE must be a positive integer');
			return size;
		}
	},
	STORAGE_DRIVER: {
		description: '"local" (disk) or "s3" (any S3-compatible bucket).',
		schema: (value) => {
			if (!value || value === 'local') return 'local' as const;
			if (value === 's3') return 's3' as const;
			throw new Error('STORAGE_DRIVER must be "local" or "s3"');
		}
	},
	UPLOAD_DIR: {
		description: 'Photo directory for the local storage driver.',
		schema: (value) => value || './uploads'
	},
	S3_ENDPOINT: {
		description: 'Endpoint for R2, B2, MinIO and other S3-compatible services.',
		schema: optional
	},
	S3_REGION: { description: 'Bucket region.', schema: (value) => value || 'us-east-1' },
	S3_BUCKET: { description: 'Bucket for the s3 storage driver.', schema: optional },
	S3_ACCESS_KEY_ID: { description: 'Access key for the s3 storage driver.', schema: optional },
	S3_SECRET_ACCESS_KEY: { description: 'Secret key for the s3 storage driver.', schema: optional },
	S3_FORCE_PATH_STYLE: {
		description: '"true" for MinIO and most self-hosted S3.',
		schema: (value) => value === 'true'
	},
	OPENBETA_API_URL: {
		description: 'OpenBeta GraphQL endpoint for the importer.',
		schema: optional
	},
	ALLOW_GUEST_REPORTS: {
		description: 'Let climbers report without an account ("false" to require sign-in).',
		schema: (value) => value !== 'false'
	},
	PUBLIC_MAP_STYLE_URL: {
		description: 'MapLibre style URL; "none" draws a plain topo sheet instead of a basemap.',
		public: true,
		schema: optional
	}
});
