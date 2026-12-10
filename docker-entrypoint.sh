#!/bin/sh
# Applies database migrations (and optionally the demo seed) before starting the app.
set -e

if [ "${MIGRATE_ON_START:-true}" = "true" ]; then
	echo "hangerlog: applying migrations"
	node scripts/migrate.js
fi

if [ "${SEED_DEMO:-false}" = "true" ]; then
	echo "hangerlog: loading demo data (skipped if crags already exist)"
	node scripts/seed.ts || true
fi

exec "$@"
