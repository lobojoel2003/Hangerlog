# syntax=docker/dockerfile:1.7
# Hangerlog production image: SvelteKit (adapter-node) + migrations + CLI scripts.

ARG NODE_VERSION=22

# ---- dependencies ----------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts --no-audit --no-fund

# ---- build -----------------------------------------------------------------
FROM deps AS build
ARG APP_VERSION
ARG BUILD_NUMBER=0
ARG GIT_SHA=unknown
ARG BUILD_DATE
ENV APP_VERSION=${APP_VERSION} \
	BUILD_NUMBER=${BUILD_NUMBER} \
	GIT_SHA=${GIT_SHA} \
	BUILD_DATE=${BUILD_DATE}
COPY . .
RUN npx svelte-kit sync && npm run build && npm prune --omit=dev --no-audit --no-fund

# ---- runtime ---------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runtime
ARG APP_VERSION
ARG BUILD_NUMBER=0
ARG GIT_SHA=unknown
ARG BUILD_DATE
LABEL org.opencontainers.image.title="Hangerlog" \
	org.opencontainers.image.description="Bolt condition and replacement tracker for climbing coalitions" \
	org.opencontainers.image.source="https://github.com/lobojoel2003/Hangerlog" \
	org.opencontainers.image.licenses="AGPL-3.0-or-later" \
	org.opencontainers.image.version="${APP_VERSION}" \
	org.opencontainers.image.revision="${GIT_SHA}" \
	org.opencontainers.image.created="${BUILD_DATE}"

RUN apk add --no-cache tini wget
WORKDIR /app
ENV NODE_ENV=production \
	PORT=3000 \
	HOST=0.0.0.0 \
	STORAGE_DRIVER=local \
	UPLOAD_DIR=/data/uploads \
	BODY_SIZE_LIMIT=15M \
	NODE_OPTIONS=--disable-warning=ExperimentalWarning

COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node migrations ./migrations
COPY --chown=node:node scripts ./scripts
# The CLI scripts (seed, import, create-user) import these TypeScript modules directly.
COPY --chown=node:node src/lib ./src/lib
COPY --chown=node:node docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data/uploads && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
	CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1

ENTRYPOINT ["/sbin/tini", "--", "docker-entrypoint.sh"]
CMD ["node", "build"]
