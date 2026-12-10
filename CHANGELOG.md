# Changelog

All notable changes to Hangerlog are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Every release is a git tag `vX.Y.Z`;
CI adds a build number (the GitHub Actions run number) shown in the app footer and `/api/health`.

## [Unreleased]

### Changed

- Upgraded the stack: SvelteKit 3, Vite 8, `@sveltejs/adapter-node` 6, TypeScript 6, ESLint 10,
  maplibre-gl 6, Vitest 5, Playwright 1.65 and current GitHub Actions versions.
- Configuration lives in the `sveltekit()` Vite plugin; `svelte.config.js` is gone and imports use
  `#lib/…` (Node subpath imports) instead of `$lib/…`.
- Environment variables are declared and validated in `src/env.ts`; invalid values fail at startup.
- The service worker is type-checked against the WebWorker library and registered as an ES module.

### Fixed

- Filing a report offline no longer leaves the form on "Sending…" when no service worker is active.
- The offline fallback page loads its scripts when shown for a page that was never saved.
- Public runtime settings are cached, so saved pages start cleanly with no signal.
- Replacement logging and report triage keep the selected bolt open after saving.

## [1.0.0] - 2026-12-10

First public release.

### Added

- **Bolt diagrams** for every route, bolt 1 up to the anchor, drawn over a photo topo or as a
  schematic when no photo exists. Tap a bolt to see its full record.
- **Condition reports** from climbers: spinner, rust, cracked hanger, loose nut, worn anchor, missing
  hanger, glue failure, rock damage or other, with severity, notes and a photo. Photos are resized on
  the phone before upload. Guests can report (configurable); a "Looks good" check-in logs inspections.
- **Offline PWA**: installable app with a service worker. "Save for offline" caches a crag's pages,
  topo photos and basemap tiles. Reports filed without signal wait in an IndexedDB outbox and send
  themselves when the phone is back online (Background Sync where supported).
- **Risk model** combining open reports with hardware age against the expected life of the steel in
  the crag's climate (plated, 304, 316, HCR, titanium × inland, humid, coastal, desert, alpine),
  weighted for anchors and ground-fall clips. Unreported bolts never rank above "replace soon".
- **Crag health map** (MapLibre) coloured by health score, with a ranked **work queue** that orders
  routes by risk × traffic and prints as a work sheet for rebolting days.
- **Replacement logging** for rebolters: brand, model, steel grade, glue-in or mechanical, diameter,
  length, removed hardware, funding source, volunteer hours, cost, crew and photo. Logging a
  replacement closes the open reports it fixes and builds a lifetime record per bolt.
- **Grant report** for funders: bolts and anchors replaced, routes and crags, volunteer hours,
  volunteers, cost, hardware breakdowns and line items, with CSV export and print-to-PDF.
- **Topo editor**: upload a wall photo, drag bolts into place (or tap to place, arrow keys to nudge),
  resize the bolt line without ever deleting bolts that have history.
- **OpenBeta import** from an area URL/UUID or a saved GraphQL JSON response, in the web UI or the
  `npm run import:openbeta` CLI. Re-imports update routes in place by OpenBeta UUID.
- **Open data**: every bolt's condition as CC BY 4.0 GeoJSON and CSV at `/api/export/`.
- Roles (climber, rebolter, steward, admin), scrypt password hashing, rate limiting, CSRF
  protection and security headers.
- Photo storage on local disk or any S3-compatible bucket (AWS S3, R2, B2, MinIO).
- Postgres + PostGIS schema with migrations, a fictional demo dataset and procedurally generated
  demo topo photos.
- Docker image (amd64 + arm64) with automatic migrations, Docker Compose stack, health checks.
- CI on every push and pull request: Prettier, ESLint, svelte-check, Vitest unit and database
  tests with coverage, Playwright end-to-end tests (desktop, phone and offline), Docker build.
- Releases from a pushed `vX.Y.Z` tag or one click in the Actions tab (which creates the tag):
  version check against `package.json` and this changelog, release bundle with checksums,
  multi-arch images on GHCR tagged `X.Y.Z`, `X.Y`, `X`, `latest` and `X.Y.Z-build.N`.

[Unreleased]: https://github.com/lobojoel2003/Hangerlog/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lobojoel2003/Hangerlog/releases/tag/v1.0.0
