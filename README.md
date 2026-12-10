<p align="center">
  <img src="docs/images/logo.svg" width="96" height="96" alt="Hangerlog logo: a bolt hanger">
</p>

<h1 align="center">Hangerlog</h1>

<p align="center">
  <strong>Bolt condition and replacement tracker for climbing coalitions.</strong><br>
  Every bolt, every anchor, one record: from the climber who spots a spinner to the grant report that pays for its replacement.
</p>

<p align="center">
  <a href="https://github.com/lobojoel2003/Hangerlog/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/lobojoel2003/Hangerlog/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/lobojoel2003/Hangerlog/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/lobojoel2003/Hangerlog?sort=semver&color=e8710a"></a>
  <a href="https://github.com/lobojoel2003/Hangerlog/pkgs/container/hangerlog"><img alt="Docker image" src="https://img.shields.io/badge/ghcr.io-hangerlog-1f2a30?logo=docker&logoColor=white"></a>
  <a href="LICENSE"><img alt="AGPL-3.0" src="https://img.shields.io/badge/code-AGPL--3.0-blue"></a>
  <a href="LICENSE-DATA.md"><img alt="CC BY 4.0" src="https://img.shields.io/badge/bolt%20data-CC%20BY%204.0-2f9e6b"></a>
</p>

<p align="center">
  <img src="docs/images/health-map.png" alt="Hangerlog health map: crags coloured by health, a ranked fix-first list and crag health rings" width="100%">
</p>

---

## Contents

- [Why Hangerlog](#why-hangerlog)
- [Features](#features)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [How risk is scored](#how-risk-is-scored)
- [Working offline at the crag](#working-offline-at-the-crag)
- [Importing routes from OpenBeta](#importing-routes-from-openbeta)
- [Open data and API](#open-data-and-api)
- [Architecture](#architecture)
- [Development and testing](#development-and-testing)
- [CI/CD, versioning and releases](#cicd-versioning-and-releases)
- [Contributing](#contributing) · [License](#license)

## Why Hangerlog

Sport climbing routes depend on bolts and anchors that volunteers drilled decades ago. Steel rusts,
hangers crack and old bolts spin in their holes. Local climbing organizations replace them with
volunteer crews and small grants, but they hear about bad bolts by chance, track them in web forms
and lose the record of which bolt was replaced, when, and with what hardware.

- **The problem is growing.** [Access Fund](https://www.accessfund.org/latest-news/news-and-events/news/addressing-the-problem-of-aging-bolts)
  warns that bolts from the 1980s and 1990s are reaching their 20th or 30th birthdays and that
  failures, rare so far, will increase.
- **The work is funded, and funders want records.** Access Fund and the American Alpine Club fund
  rebolting through the Anchor Replacement Fund, which gave grants to seven local organizations in
  [2024](https://accessfund.org/latest-news/access-fund-announces-2024-anchor-replacement-fund-awardees).
- **Climbers will report if it is easy.** When Spokane's Bower Climbing Coalition opened a bad-bolt
  form it got about 12 reports in the first week; before that it learned of bad bolts only by chance
  ([Spokesman-Review](https://www.spokesman.com/stories/2022/jan/30/bad-bolt-bad-bolt-whatcha-gonna-do)).
  Climbers on Mountain Project asked for a bolt database anyone can update, with a photo on every
  bad-bolt notice ([forum thread](https://www.mountainproject.com/forum/topic/116511435/feature-modification-request-optimize-condition-reports)).
- **Nothing fits.** Route guides such as Mountain Project and OpenBeta describe routes, not the
  condition of each bolt. Coalitions use Google Forms and spreadsheets. The only bolt-focused project
  on GitHub is a single-crag app for Taiwan's Longdong ([longdong](https://github.com/tocc-climbing/longdong)).

Hangerlog gives every route a bolt diagram, lets anyone report a bad bolt from the base of the route
(even with no signal), ranks the work by risk and traffic, and turns every replacement into a
lifetime record and the report grant funders ask for.

## Features

### A bolt diagram for every route

Bolt 1 up to the anchor, traced over a photo topo (or drawn as a schematic until someone uploads a
photo). Each bolt is coloured by its condition. Tap one to see its hardware, age, expected life,
last inspection and full history.

<p align="center"><img src="docs/images/route-topo.jpg" alt="Route page: bolt diagram over a photo topo next to the selected bolt's hardware facts and lifetime record" width="100%"></p>

### Report a bad bolt in seconds, with or without signal

Pick the problem (spinner, rust, cracked hanger, loose nut, worn anchor, missing hanger, glue
failure, rock damage), how serious it is, and snap a photo. Photos are resized on the phone before
upload. No signal? The report waits on the phone and sends itself when you're back in range.
Climbers who just checked a bolt can tap **Looks good** to log the inspection.

<p align="center">
  <img src="docs/images/mobile-topo.jpg" alt="Phone: bolt diagram on a sea cliff with bolt 4 selected" width="32%">
  &nbsp;
  <img src="docs/images/mobile-report.png" alt="Phone: report form with issue types like spinner, rust and cracked hanger" width="32%">
</p>

### Crag health and a work queue ranked by risk × traffic

Reports roll up into a crag health map and a work queue that puts the riskiest, busiest routes first.
Reported bolts are listed one by one; bolts flagged only by age are grouped. Print it as a work sheet
for the next rebolting day.

<p align="center"><img src="docs/images/work-queue.png" alt="Work queue: routes ranked by priority with urgent reported bolts and grouped aging bolts" width="100%"></p>

<p align="center"><img src="docs/images/crag.png" alt="Crag page: health ring, stats, routes grouped by sector with their condition, map of routes" width="100%"></p>

### A lifetime record and the grant report funders ask for

Rebolters log what they placed: brand, model, steel grade, glue-in or mechanical, diameter, length,
what they removed, funding source, volunteer hours, cost, crew and a photo. Logging a replacement
closes the open reports it fixes. The grant report totals bolts and anchors replaced, routes and
crags, volunteers, hours and cost for any period and funding source, with CSV export and print to PDF.

<p align="center"><img src="docs/images/grant-report.png" alt="Grant report: bolts and anchors replaced, volunteer hours, cost, breakdown by steel, type, brand and funding" width="100%"></p>

### Trace topos in the browser

Upload a straight-on photo of the wall and drag each bolt into place, tap to place, or nudge with the
arrow keys. Change the bolt count without ever losing a bolt that has history.

<p align="center"><img src="docs/images/topo-editor.jpg" alt="Topo editor: bolts placed on a wall photo, with photo upload, bolt placement and bolt count controls" width="100%"></p>

### And also

- **Roles:** climbers report; rebolters log hardware, trace topos and triage reports; stewards add
  crags, import routes and run grant reports; admins manage people. The first account on a fresh
  install becomes the admin.
- **OpenBeta import** of crags, sectors, routes and bolt counts, re-runnable without touching history.
- **Open data:** every bolt's condition as CC BY 4.0 GeoJSON and CSV.
- **Installable PWA** that works offline, built for one bar of signal and bright sun.
- **Self-hostable** with one `docker compose up`; photos on disk or any S3-compatible bucket.

> **Demo data is fictional.** The crags, routes, reports and photos in the demo seed and these
> screenshots are made up (the rock faces are procedurally generated). They describe no real crag.

## Quick start

### Docker Compose (recommended)

```bash
git clone https://github.com/lobojoel2003/Hangerlog.git
cd Hangerlog
docker compose up --build
```

Open <http://localhost:3000>. The stack starts Postgres + PostGIS, applies migrations and loads the
fictional demo data. Sign in with `admin@example.org`, `rebolter@example.org` or
`climber@example.org`, password `hangerlog-demo`.

For a real deployment, use the published image and turn the demo off:

```bash
docker run -d --name hangerlog -p 3000:3000 \
  -e DATABASE_URL=postgres://user:pass@db-host:5432/hangerlog \
  -e ORIGIN=https://bolts.example.org \
  -v hangerlog-data:/data \
  ghcr.io/lobojoel2003/hangerlog:1
```

Then create the first admin, either by signing up (the first account becomes admin) or with:

```bash
docker exec -it hangerlog node scripts/create-user.ts --email you@example.org --name "Your Name" --role admin
```

### From source

Requires Node.js 22.18+ and Postgres 14+ with PostGIS.

```bash
npm ci
cp .env.example .env      # set DATABASE_URL
npm run db:reset          # migrate + demo data (use db:migrate for an empty install)
npm run dev               # http://localhost:5173
```

Production build: `npm run build && node build` (adapter-node; listens on `PORT`, default 3000).

## Configuration

Every variable is declared and validated in [`src/env.ts`](src/env.ts); an invalid value such as
`STORAGE_DRIVER=ftp` stops the server at startup with a clear message.

| Variable                                   | Default                                  | Purpose                                                                     |
| ------------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------- |
| `DATABASE_URL`                             | (required)                               | Postgres connection string. The database needs the PostGIS extension.       |
| `ORIGIN`                                   | (required in production)                 | Public URL of the app, used for CSRF checks behind a proxy.                 |
| `PORT` / `HOST`                            | `3000` / `0.0.0.0`                       | Where `node build` listens.                                                 |
| `BODY_SIZE_LIMIT`                          | `15M` in Docker                          | Max request body. adapter-node's default of 512 KB is too small for photos. |
| `STORAGE_DRIVER`                           | `local`                                  | `local` (disk) or `s3` (any S3-compatible bucket).                          |
| `UPLOAD_DIR`                               | `./uploads` (`/data/uploads` in Docker)  | Photo directory for the `local` driver.                                     |
| `S3_BUCKET`, `S3_REGION`                   | none, `us-east-1`                        | Bucket and region for the `s3` driver.                                      |
| `S3_ENDPOINT`                              | AWS                                      | Endpoint for R2, B2, MinIO and other S3-compatible services.                |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | instance credentials                     | Credentials for the `s3` driver.                                            |
| `S3_FORCE_PATH_STYLE`                      | `false`                                  | `true` for MinIO and most self-hosted S3.                                   |
| `PUBLIC_MAP_STYLE_URL`                     | OpenFreeMap Liberty                      | MapLibre style URL. `none` draws a plain topo sheet instead of a basemap.   |
| `OPENBETA_API_URL`                         | `https://api.openbeta.io/`               | OpenBeta GraphQL endpoint for the importer.                                 |
| `ALLOW_GUEST_REPORTS`                      | `true`                                   | Let climbers report without an account (rate limited per IP).               |
| `DATABASE_POOL_SIZE`                       | `10`                                     | Postgres connection pool size.                                              |
| `MIGRATE_ON_START` (Docker)                | `true`                                   | Apply pending migrations when the container starts.                         |
| `SEED_DEMO` (Docker)                       | `false` (`true` in `docker-compose.yml`) | Load the fictional demo data into an empty database on start.               |

## How risk is scored

The model is deliberately simple so a volunteer can explain a ranking at a board meeting. The full
version lives in [`src/lib/risk.ts`](src/lib/risk.ts) and on the app's About page.

1. **Condition** from open reports: low 15, moderate 40, high 62, critical 100; +8 for each extra
   report on the same bolt.
2. **Age** against the expected life of that steel in that climate, shortened 15% for mechanical
   bolts. 70 at the end of expected life, 100 at 1.5×. Without a logged installation, Hangerlog
   assumes the steel typical for the bolting year (plated before 1995, 304 until 2010, then 316).
3. **Likelihood** = 1 − (1 − condition)(1 − 0.6 × age).
4. **Hazard** = likelihood × consequence: ×1.5 for anchors, ×1.25 for the first two clips. A bolt
   nobody has reported tops out at _replace soon_: only eyes on the bolt make it _urgent_.
5. **Priority** (work queue order) = route hazard (worst bolt, +5 per extra bad bolt) × traffic
   factor (0.6 for rarely climbed to 1.4 for classics).

| Expected life (years, glue-in) | Inland | Humid | Coastal | Desert | Alpine |
| ------------------------------ | -----: | ----: | ------: | -----: | -----: |
| Zinc-plated                    |     25 |    15 |       6 |     30 |     25 |
| Stainless 304                  |     40 |    30 |      12 |     45 |     40 |
| Stainless 316                  |     50 |    40 |      25 |     50 |     50 |
| HCR                            |     60 |    60 |      50 |     60 |     60 |
| Titanium                       |     80 |    80 |      70 |     80 |     80 |

Bands: **Good** < 25 · **Watch** 25–49 · **Replace soon** 50–74 · **Urgent** ≥ 75. These are planning
figures, not engineering guarantees: always inspect fixed hardware before you trust it.

## Working offline at the crag

- **Save for offline** on a crag page caches the crag, every route page and its data, topo and report
  photos, and basemap tiles (zoom 10–15 around the routes) in the browser.
- Pages use network-first caching, so anything you have opened recently also works offline.
- Reports filed with no signal go into an IndexedDB outbox. The header shows how many are queued;
  they send automatically when the phone reconnects (and via Background Sync on Android/Chrome even
  if the tab is closed). Each report carries a client ID, so a retried upload is never duplicated.
- If tiles are unreachable the map falls back to a plain topo sheet, so crags and routes still show.

## Importing routes from OpenBeta

Stewards can paste an OpenBeta area URL or UUID at **Import**, preview the routes, and import. Sub-areas
become sectors; OpenBeta bolt counts become bolt diagrams (routes without a count are imported without
bolts so you can map them later). Trad routes and boulders are skipped unless you include trad routes
that have bolts. Re-importing updates names, grades and coordinates in place by OpenBeta UUID and never
touches bolt history.

```bash
npm run import:openbeta -- https://openbeta.io/area/<uuid> --environment coastal --bolted-year 1992
npm run import:openbeta -- --file saved-area.json --dry-run   # import a saved GraphQL response
```

## Open data and API

| Endpoint                                     | Description                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /api/export/bolts.geojson`              | Every bolt with route, condition, hazard, hardware and last inspection. CC BY 4.0.       |
| `GET /api/export/bolts.csv`                  | The same as CSV.                                                                         |
| `POST /api/bolts/:id/reports`                | File a condition report (multipart; see `src/routes/api/bolts/[id]/reports/+server.ts`). |
| `GET /api/crags/:slug/offline`               | Pages, photos and bounding box a phone needs to use a crag offline.                      |
| `GET /api/health`                            | Version, build number, commit and database status.                                       |
| `GET /grant-report.csv?from&to&crag&funding` | Grant report line items (stewards).                                                      |

## Architecture

| Layer      | Choice                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| App        | [SvelteKit 3](https://svelte.dev/docs/kit) + Svelte 5 on Vite 8, TypeScript, server-rendered, `adapter-node`                 |
| Offline    | Service worker (app shell precache, network-first pages, cache-first photos and tiles), IndexedDB outbox                     |
| Maps       | [MapLibre GL JS](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) vector tiles (no API key)                 |
| Database   | PostgreSQL + [PostGIS](https://postgis.net), plain SQL migrations, [`postgres`](https://github.com/porsager/postgres) client |
| Photos     | Local disk or any S3-compatible storage via the AWS SDK; resized in the browser before upload                                |
| Route data | [OpenBeta](https://openbeta.io) GraphQL API (CC0)                                                                            |
| Auth       | Email + password (scrypt), server-side sessions, role-based permissions                                                      |

```
src/
  lib/
    risk.ts               risk model (pure, unit tested)
    openbeta.ts           OpenBeta query + import planning
    grant-report.ts       funder report aggregation + CSV
    offline/              outbox, connectivity, "save for offline"
    components/           Topo (bolt diagram), Map, ReportForm, InstallForm, …
    server/               db, auth, queries, mutations, storage, importer
  routes/                 pages and API endpoints
  service-worker.ts       offline caching + background sync
migrations/               SQL migrations (applied in order, once)
scripts/                  migrate, seed, import-openbeta, create-user, screenshots
tests/                    unit, integration (Postgres) and Playwright e2e tests
```

## Development and testing

```bash
npm run dev            # dev server with HMR
npm run lint           # Prettier + ESLint
npm run check          # svelte-check (TypeScript)
npm test               # unit tests (Vitest)
TEST_DATABASE_URL=postgres://hangerlog:hangerlog@localhost:5432/hangerlog_test npm run test:coverage
npm run build && npm run db:reset && npx playwright test   # end-to-end, desktop + phone + offline
npm run screenshots    # regenerate docs/images from a running demo instance
```

The database tests drop and re-create the schema of `TEST_DATABASE_URL`, so point it at a throwaway
database. See [CONTRIBUTING.md](CONTRIBUTING.md) for more.

## CI/CD, versioning and releases

- **CI** ([`ci.yml`](.github/workflows/ci.yml)) runs on every push to `main` and every pull request:
  Prettier + ESLint, svelte-check, Vitest unit and Postgres/PostGIS integration tests with coverage,
  Playwright end-to-end tests against the production build (desktop, phone, offline outbox) and a
  Docker build. Pushes to `main` publish `ghcr.io/lobojoel2003/hangerlog:edge` and
  `:X.Y.Z-build.N` images.
- **Versioning** follows [SemVer](https://semver.org). The version lives in `package.json`; each
  release is a `vX.Y.Z` git tag with notes in [CHANGELOG.md](CHANGELOG.md).
- **Build numbers** are the GitHub Actions run number. The version, build number and commit are
  compiled into the app and shown in the footer and at `/api/health`, e.g. `v1.0.0 (build 42, 1a2b3c4)`.
- **Releases** ([`release.yml`](.github/workflows/release.yml)) run when a `v*.*.*` tag is pushed:
  check the tag against `package.json` and the changelog, run the full CI suite, build a release
  bundle with SHA-256 checksums, publish multi-arch (amd64 + arm64) images tagged `X.Y.Z`, `X.Y`,
  `X`, `latest` and `X.Y.Z-build.N`, and create the GitHub release with the changelog notes.

```bash
npm run release:patch      # or release:minor / release:major: bumps version, commits, tags
git push --follow-tags     # the Release workflow does the rest
```

Or release from GitHub without a terminal: **Actions → Release → Run workflow** on `main`. Leave
the tag empty and the workflow tags the version in `package.json` (creating the tag if it doesn't
exist), then runs the same pipeline.

## Contributing

Bug reports, ideas and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Report
security problems privately as described in [SECURITY.md](SECURITY.md).

## License

- **Code:** [GNU AGPL-3.0-or-later](LICENSE). If you run a modified Hangerlog for others, share your changes.
- **Bolt data:** [CC BY 4.0](LICENSE-DATA.md). Route data imported from OpenBeta stays CC0.

Hangerlog is a record-keeping and prioritisation tool. A "good" rating is not a guarantee that a bolt
is safe. Inspect fixed hardware before you trust it.
