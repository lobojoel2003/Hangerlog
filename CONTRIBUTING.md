# Contributing to Hangerlog

Thanks for helping keep bolts safe. Issues and pull requests are welcome.

## Development setup

Requirements: Node.js 22.18+ (see `.nvmrc`) and Postgres 14+ with PostGIS, or Docker.

```bash
npm install
cp .env.example .env            # point DATABASE_URL at your database
docker compose up -d db         # or use your own Postgres + PostGIS
npm run db:reset                # migrate and load the fictional demo data
npm run dev                     # http://localhost:5173
```

Demo accounts use the password `hangerlog-demo`: `admin@example.org`, `rebolter@example.org`,
`climber@example.org`.

## Checks

Run these before opening a pull request; CI runs the same commands.

```bash
npm run lint        # Prettier + ESLint
npm run check       # svelte-check (types)
npm test            # unit tests
TEST_DATABASE_URL=postgres://…/hangerlog_test npm run test:coverage   # + database tests
npm run build && npx playwright test                                  # end-to-end
```

The database tests drop and re-create the schema of `TEST_DATABASE_URL`: use a throwaway database.

## Database changes

Add a new file in `migrations/` (`002_short_name.sql`, …). Never edit a migration that has been
released. `npm run db:migrate` applies pending migrations; the Docker image applies them on start.

## Commits and versioning

- Write commit messages in the imperative (`Add glue-in torque field`), optionally with a
  [Conventional Commits](https://www.conventionalcommits.org/) prefix (`feat:`, `fix:`, `docs:`).
- Add a line under `## [Unreleased]` in `CHANGELOG.md` for anything user-visible.
- Versions follow [SemVer](https://semver.org/). To cut a release, move the Unreleased notes under a
  new version heading, then:

  ```bash
  npm run release:minor   # or release:patch / release:major: bumps package.json, commits, tags vX.Y.Z
  git push --follow-tags
  ```

  The Release workflow checks that the tag matches `package.json` and the changelog, runs CI, builds
  the bundle and Docker images (build number = workflow run number) and publishes the GitHub release.

  Without a terminal, commit the version bump and changelog to `main`, then use **Actions → Release →
  Run workflow**. With the tag left empty it tags `v<package.json version>` and runs the same pipeline.

## Code of conduct

Be kind, assume good faith, and keep discussion about the work. Maintainers may remove comments or
contributors that make the project unwelcoming.
