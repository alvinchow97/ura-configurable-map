# AI Usage Log

A running record of AI assistance on this project. It is the source for the README's
**AI usage disclosure**, which must cover the tools used and what for, one accepted
suggestion, one rejected or changed suggestion, and how the work was verified.
How and when to log is defined in [`AGENTS.md`](../AGENTS.md#ai-usage-log-mandatory).

## Summary

Written up as the README's [AI usage disclosure](../README.md#ai-usage-disclosure) (#18).

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.5, desktop app), the only AI tool | Brief and starter analysis; architecture and decision-log drafts; implementing every issue as a PR (reviewed and merged by me); unit, integration and component tests and mutation checks; browser verification as Alice, Bob and anonymous; GitHub workflow, CI and Dependabot setup; README, architecture doc and diagrams |

- **Accepted example (used in the README):** the shared Zod contract, one definition for
  API validation, OpenAPI, web types and editor errors (AI-001, AI-006, AI-013, AI-015).
  Other strong candidates: the guarded UPDATE for race-free publish (AI-019), and "Save as"
  over immutable configs (AI-017).
- **Rejected or changed example (used in the README):** SQLite → PostgreSQL, so the rules
  became DB constraints (AI-001). Also my choice to review and merge every PR myself rather
  than let the AI merge (AI-002).
- **Verification approach:**
  - CI on every PR: typecheck, lint, format, migration and OpenAPI drift checks, 228
    tests against real PostgreSQL, build, and a Docker smoke test of the full stack
  - a fresh-clone run of the README before submission (AI-023)
  - mutation checks on rule-heavy changes
  - browser checks per UI PR, then my review before merging
  - mistakes caught this way: AI-010 (deleted migration), AI-012 (wrong test), AI-021
    (invalid SVG), AI-013/015/017 (UI issues found only in a browser)

---

## Entry template

```markdown
### AI-NNN — <short task title>
- **Date:** YYYY-MM-DD
- **Tool / model:** e.g. Claude Code (Claude Opus 5.5)
- **Issue / PR:** #<n> / #<n> (or "pre-repo")
- **Task:** what the AI was asked to do, in one or two sentences
- **Output kept:** files or areas affected
- **Accepted:** suggestions taken as-is (and why they were good)
- **Changed / rejected:** what the human altered or declined, and why
- **Verification:** how correctness was checked; say "not yet verified" if it hasn't been
- **README candidate:** [ ] accepted example  [ ] rejected/changed example
```

---

## Entries

### AI-001 — Architecture design & repo workflow setup
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** pre-repo (before the GitHub repo and board existed)
- **Task:** Summarise the assignment brief, walk through the starter repo, propose a
  system architecture, set up the GitHub Issues/Projects workflow, and create the
  agent instruction files.
- **Output kept:** `docs/architecture.md`, `docs/backlog.md`, `.github/ISSUE_TEMPLATE/*`,
  `.github/pull_request_template.md`, `scripts/github-bootstrap.sh`, `CLAUDE.md`,
  `AGENTS.md`, this log, `.github/dependabot.yml`.
- **Dependabot config:** I supplied GitHub's starter template and asked for a daily
  interval. The AI filled in the blank `package-ecosystem` as `npm`, which also covers
  pnpm via `pnpm-lock.yaml`. It left out a `github-actions` entry until CI exists (#3).
- **Accepted:**
  - Node + TypeScript (Fastify) backend in a pnpm monorepo, with a shared Zod
    `Configuration` schema package, so types, validation and OpenAPI come from one source
  - Stub `X-User-Id` identity isolated in one plugin, so sharing can be demoed between two
    users without building auth
  - Sharing works by publishing (a visibility flag) plus a `?config=<id>` deep link.
    Configurations are immutable.
  - Keep the provided `Configuration` shape as schema v1 so the provided `configure()`
    helper keeps working unchanged
- **Changed / rejected:**
  - The AI recommended **SQLite** for zero-setup storage. I chose **PostgreSQL via
    Docker** instead, to show a realistic relational model (JSONB, partial unique index
    for the single default, CHECK constraints) at the cost of requiring Docker.
- **Verification:**
  - Read the starter source and the ArcGIS feature service's field list
    (`?f=json`, 57 fields, 1,148 points) to confirm the schema analysis
  - `bash -n` syntax check on the bootstrap script, then ran it against the real repo.
    Confirmed 19 issues, 5 milestones, 21 labels and 19 board items with statuses, and
    a re-run created no duplicates.
  - The AI's first run targeted the upstream starter repo, because `gh` prefers an
    `upstream` remote. It failed with a 404 and created nothing. Fixed with
    `gh repo set-default` and a guard in the script.
  - Rendered all 4 Mermaid diagrams locally with mermaid@11.4.1: all parse and render.
    Not yet checked on GitHub itself, because the repo is private.
- **README candidate:** [x] accepted example  [x] rejected/changed example

### AI-002 — PR-only workflow in AGENTS.md
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #25
- **Task:** I decided that every change must go through a PR from now on. The AI turned
  that into a step-by-step workflow for agents.
- **Output kept:** `AGENTS.md` (workflow section)
- **Accepted:**
  - The AI's proposed 7-step flow: issue, branch, commits, AI log, PR, hand-off, cleanup
  - Board status moves at each step
- **Changed / rejected:** The AI offered three merge policies, including having the AI
  merge its own PRs once CI passed. I chose to **review and merge every PR myself**, so
  there is always a human review step.
- **Verification:**
  - Checked whether GitHub could enforce the rule: rulesets and branch protection return
    403 on a private repo on the Free plan. The rule is documented as enforced by
    convention.
  - This change itself went through the new flow: issue #25, a branch, and a PR.
- **README candidate:** [ ] accepted example  [x] rejected/changed example

### AI-003 — Restructure into a pnpm monorepo
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #1
- **Task:** Move the starter into `apps/web`, then set up the pnpm workspace, a shared
  tsconfig base, ESLint and Prettier, and placeholder `apps/api` and
  `packages/config-schema` packages.
- **Output kept:**
  - root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`
    and the Prettier config
  - `apps/web` (moved with `git mv`, so history is kept), the placeholder packages, and
    the `CLAUDE.md` commands
- **Accepted:**
  - A pnpm `catalog:` to pin TypeScript once for every package
  - Non-type-aware ESLint for speed
  - Prettier formatting in a separate commit, so the move shows up as clean renames in review
- **Changed / rejected:**
  - The AI first left the install-script approvals implicit. pnpm 12 fails the install
    on unapproved build scripts, so the decision is now recorded explicitly in
    `allowBuilds`: allow `esbuild` (Vite needs it), deny the ArcGIS telemetry package
    `@vaadin/vaadin-usage-statistics`.
  - The AI kept TypeScript on 5.9 and didn't take TypeScript 7, because typescript-eslint
    supports TypeScript < 6.1 only. This affects Dependabot PR #24.
- **Verification:**
  - `pnpm install --frozen-lockfile`, `pnpm check` (typecheck, lint, format) and
    `pnpm build` all pass.
  - Ran `pnpm dev` and checked in a browser: the map and table load all 1,148 features,
    the sample config is applied (colour by `Leaf_Area`, size by `Leaf_Bmass`, 2 columns),
    and the console shows no errors.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-004 — Docker Compose for PostgreSQL
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #2
- **Task:** Add a Postgres 16 Compose service with a healthcheck and a named volume,
  and an `.env.example` documenting the connection string and ports.
- **Output kept:**
  - `docker-compose.yml`, `docker/postgres/init/01-create-test-db.sql` and `.env.example`
  - `db:*` scripts in the root `package.json`, and the commands in `CLAUDE.md`
- **Accepted:**
  - Every Compose variable has a default (`${VAR:-default}`), so `pnpm db:up` works
    without a `.env` file
  - The port is bound to `127.0.0.1` only
  - A separate `configmap_test` database is created by an init script, so integration
    tests never touch dev data
  - `docker compose up --wait` makes `db:up` return only once the database is healthy
- **Changed / rejected:** Nothing rejected. Running the API and web inside Compose was
  deliberately left out: they run on the host with `pnpm dev`. That's noted in the file
  as a later extension.
- **Verification:**
  - Docker Desktop was installed but not running, and its CLI wasn't on the PATH. The
    AI started Docker Desktop and used its bundled CLI for these checks.
  - `docker compose config` validates the file.
  - `pnpm db:up` reported the container healthy, running PostgreSQL 16.16.
  - Both databases exist, and the port is reachable from the host.
  - A row survived `db:down` + `db:up`. `db:reset` wiped it and recreated the test database.
  - `db:psql` connects. `pnpm check` passes.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-005 — GitHub Actions CI
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #3 / #31
- **Task:** Add a CI workflow that runs typecheck, lint, test and build on PRs and on
  main, with a Postgres service for future integration tests.
- **Output kept:**
  - `.github/workflows/ci.yml` and `.nvmrc`
  - a root `test` script, the `github-actions` ecosystem in `.github/dependabot.yml`,
    and the CI notes in `CLAUDE.md`
- **Accepted:**
  - Actions are pinned to full commit SHAs, with Dependabot keeping them current
  - Least-privilege `contents: read`, and superseded runs are cancelled
  - The CI Postgres service mirrors `docker-compose.yml` and exposes `TEST_DATABASE_URL`
  - Node comes from `.nvmrc`, so CI matches local
- **Changed / rejected:**
  - The first CI run failed: `vite build` ran out of memory at Node's default heap
    (about 2 GB on the private-repo runner). It works locally only because Node sizes
    its heap from the Mac's larger memory.
  - The fix raises the heap with `NODE_OPTIONS` on the build step only, with a comment
    explaining why.
- **Verification:**
  - The AI tried to lint the workflow with `actionlint` in Docker, but Claude Code's
    permission check blocked it (it pulls an unpinned image), so it was skipped.
  - `pnpm check` passed locally.
  - The real check was the PR itself. Run 44905395566 failed at Build with an OOM, which
    shows CI catches build breakage. After the fix, run 44905741452 passed every step
    in about 1m40s.
- **README candidate:** [ ] accepted example  [x] rejected/changed example

### AI-006 — Shared Zod Configuration v1 schema and validators
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #4
- **Task:** Turn the starter's `Configuration` type into a shared Zod schema with the
  validation rules from the issue, and make `apps/web` use it.
- **Output kept:**
  - `packages/config-schema` (`configuration.ts`, `fields.ts`, `validate.ts`, and 30
    Vitest tests)
  - `apps/web/src/configuration.ts` now imports the shared type
  - decision D10 in `docs/architecture.md`, and the `CLAUDE.md` notes
- **Accepted:**
  - Two validation layers: structural (works anywhere) and semantic (checks against the
    dataset's field snapshot)
  - Strict objects, so unknown keys are rejected rather than silently dropped (D10)
  - Validation errors come out as flat `{ path, message }` issues, for both API 422s and
    the editor's inline errors
  - Empty `symbolConfig` is allowed (points use the default symbol). OID and date fields
    are excluded from ramps.
  - The web app imports the type only, so Zod stays out of the bundle
- **Changed / rejected:** Nothing yet from the reviewer. The AI corrected one of its own
  mistakes: the tests used `structuredClone`, which failed `tsc` because the shared
  package deliberately has no DOM or Node types. It was replaced with a JSON deep copy.
- **Verification:**
  - All 30 unit tests pass. That includes the starter's own sample config, which must
    stay valid.
  - **Mutation check:** the AI deliberately broke two rules (allowed equal stop values,
    allowed OID ramps). Exactly the matching tests failed. The code was restored and
    all tests pass again.
  - `pnpm check` and `pnpm build` pass, and the built web bundle contains no Zod.
  - Ran `pnpm dev`: the sample config is still applied in the browser (colour, size,
    2 columns), with no console errors.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example (useful
  for "how you verified": the mutation check)

### AI-007 — Restore green main; group Dependabot updates
- **Date:** 2026-11-21
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #34
- **Task:** `main` failed CI after Dependabot PRs #23/#24/#28/#29 were merged, and PR #33
  conflicted. Find the cause, fix it, and decide whether to turn off major bumps.
- **Output kept:**
  - `apps/web/src/vite-env.d.ts`, `.github/dependabot.yml` (groups and an ignore rule)
  - the TypeScript catalog pinned to `~6.0.3`, and the `CLAUDE.md` notes
- **Accepted:**
  - **Diagnosis:** TypeScript 6 turns on `noUncheckedSideEffectImports` by default, so
    `import "./index.css"` failed (TS2882). Vite's standard `vite/client` type
    reference fixes it.
  - Dependabot policy "group, don't block":
    - one PR for all minor and patch updates
    - `@arcgis/*` always grouped
    - majors stay as separate PRs
    - only TypeScript >= 6.1 ignored, because typescript-eslint's peer range is < 6.1
  - Tightening the catalog from `^6.0.3` to `~6.0.3`, because the caret would still allow 6.1
- **Changed / rejected:**
  - "Turn off major bumps" was the starting idea. The AI checked GitHub's docs: `ignore`
    rules apply to "version updates and security updates" alike. A blanket major ignore
    could therefore hide a security fix. I chose grouping instead.
  - The AI's earlier assumption that the separately bumped ArcGIS packages were out of
    sync was checked and found harmless: map-components only needs `@arcgis/core` ^5.1.0.
- **Verification:**
  - Reproduced TS2882 locally on `main` before fixing.
  - After the fix: typecheck, lint, test and build all pass on TS 6.0.3 + Vite 6.4.5.
  - The app runs in the browser (layer loaded, config applied, no failed requests after
    a reload).
  - Not verifiable before merge: whether GitHub accepts the new `dependabot.yml`. Check
    the Dependabot status in the repo's Insights → Dependency graph after merging.
- **README candidate:** [ ] accepted example  [x] rejected/changed example

### AI-008 — Vite 8 + @vitejs/plugin-react 6 upgrade
- **Date:** 2026-11-22
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #38
- **Task:** Dependabot split a coupled upgrade into PRs #37 (Vite 8) and #32
  (plugin-react 6). Replace them with one combined upgrade.
- **Output kept:**
  - `apps/web/package.json` and the lockfile
  - a `vite` group in `.github/dependabot.yml`, and the `CLAUDE.md` tooling notes
- **Accepted:**
  - Upgrading both together, with a Dependabot group so future majors also arrive together
  - Letting Dependabot auto-close #32 and #37 once this merges, instead of closing them by hand
- **Changed / rejected:**
  - CI on #37 alone was **green**, but the AI checked the peer ranges: plugin-react 4.7
    supports Vite ≤ 7 only. A green build doesn't prove that combination is supported,
    so #37 wasn't merged on its own.
  - The AI kept the old CI heap flag rather than removing it in the same PR, to keep the
    change focused. It's flagged as a likely-unnecessary follow-up.
- **Verification:**
  - Peer ranges checked on npm. The install produced no peer warnings.
  - `pnpm check`, 30 tests and `pnpm build` pass. The build dropped from about 11s to
    about 1s (Rolldown), with about 1.4 GB peak resident memory.
  - Browser, dev server: blank map on the very first load while Vite pre-bundled the
    ArcGIS SDK, then a full render after about 20s (1,148 rows, colour and size,
    legend, 2 columns). The AI waited and re-checked instead of assuming a regression.
  - Browser, production build via `vite preview`: renders correctly, with no failed
    requests and no console errors.
- **README candidate:** [ ] accepted example  [x] rejected/changed example

### AI-009 — API scaffold: Fastify, OpenAPI, /health, problem+json
- **Date:** 2026-11-22
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #5
- **Task:** Scaffold `apps/api` with a Fastify + Zod type provider, Swagger UI at `/docs`,
  a `/health` endpoint and a central RFC 7807 error handler.
- **Output kept:**
  - `apps/api/src`: `app.ts`, `server.ts`, `config.ts`, `errors.ts`, and the
    `plugins/{error-handler,database,openapi}.ts` and `routes/health.ts` files
  - `apps/api/test/app.test.ts` (9 integration tests)
  - a `formatPath` export in config-schema
  - root `dev`, `dev:web` and `dev:api` scripts, decision D11, and the `CLAUDE.md` notes
- **Accepted:**
  - `buildApp()` is separate from `server.ts`, so tests can use `app.inject()`
  - Startup fails fast when environment variables are invalid (checked with Zod)
  - A pg pool with connect timeouts, so `/health` fails fast
  - The 400-vs-422 convention: 400 for a malformed request, 422 for a domain rule violation
  - Errors use the same `{ path, message }` shape as the shared schema
  - A 500 never leaks internal details
  - **Node native type stripping** instead of a build step or tsx (D11). This was checked
    first with a probe script that imports the workspace `.ts` package.
- **Changed / rejected:**
  - Scope grew slightly: the issue asked for `/health`, and the AI added a real DB check
    with a pg pool, which #6 builds on, rather than a static "ok".
  - Swagger shows `Problem` and `ProblemInput` (the generator creates input and output
    variants). It was left as is: harmless, and less work than a custom transform.
- **Verification:**
  - Read the type provider's source to confirm how validation errors are shaped before
    mapping them.
  - 9 integration tests against the real `configmap_test` Postgres pass. They cover
    health ok/503, 404, a 400 with field paths, ProblemError passthrough, a 500 that
    doesn't leak, malformed JSON, the OpenAPI spec and Swagger UI.
  - **Mutation check:** making 500s leak `error.message` and sending `application/json`
    instead of problem+json made 4 tests fail. Restored afterwards.
  - Ran the server: `/health` returned `{"status":"ok","checks":{"database":"ok"}}`, and
    Swagger UI rendered OpenAPI 3.1 with `/health`.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-010 — Database schema, migrations and seed
- **Date:** 2026-11-22
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #6
- **Task:** Drizzle schema and SQL migrations with the business-rule constraints, plus an
  idempotent seed (demo users, dataset field snapshot, 1 default config).
- **Output kept:**
  - `apps/api/src/db/{schema,client,migrate}.ts`, `src/db/seed/` (with a 56-field snapshot
    of the ArcGIS service), `src/scripts/db.ts` and `drizzle/0000_init.sql`
  - 21 new integration tests, `vitest.config.ts`
  - a CI step that fails on schema/migration drift, `db:*` scripts, and the `CLAUDE.md` notes
- **Accepted:**
  - Business rules enforced as DB constraints:
    - a partial unique index for one default per dataset
    - CHECKs for system ⇔ no owner, default ⇒ system, and published_at ⇔ published
    - `UNIQUE NULLS NOT DISTINCT` names, so system names are unique too
  - Visibility as text + CHECK rather than a Postgres enum, which is easier to extend
  - An idempotent seed, validated against the field snapshot before inserting
  - Migrations as an explicit step, not run on API startup
  - CI regenerates the migrations and fails if `schema.ts` and the committed SQL differ
- **Changed / rejected:**
  - The default config extends the starter's sample: same symbology, but 7 useful table
    columns instead of 2.
  - **AI mistake, caught and fixed:** while testing the drift check, the AI ran
    `git clean` on `apps/api/drizzle/`, which was not yet committed. That deleted the
    real migration, not just the simulated drift. It was regenerated from `schema.ts`
    and checked to have the same 13 constraints and 3 indexes. Because the regenerated
    migration has a new timestamp, the dev database (only seed data at the time) had to
    be rebuilt. Lesson: commit or stage generated files before experimenting near them.
  - Prettier reformatted drizzle-kit's JSON, which would make the drift check fail in
    CI. `apps/api/drizzle` is now in `.prettierignore`.
- **Verification:**
  - `pnpm db:setup` run twice: created on the first run, "already present" on the second.
    Inspected the rows with psql.
  - 30 API tests pass against real Postgres: one per constraint (each asserting the
    exact constraint name), FKs, seed contents, seed idempotency, and the seeded default
    passing full validation.
  - **Mutation check:** deleting the partial unique index and the owner CHECK from the
    migration made exactly those 3 tests fail. Restored afterwards.
  - The drift check passes when in sync and fails on a simulated schema change.
- **README candidate:** [ ] accepted example  [x] rejected/changed example (the
  `git clean` mistake is a candid "how I verified / what went wrong" example)

### AI-011 — Read endpoints and visibility rules
- **Date:** 2026-11-22
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #7
- **Task:** `GET` the default config, one config by id (404 for others' private
  configs) and lists with `scope`, plus the layering for all the API work that follows.
- **Output kept:**
  - `apps/api/src/{routes/configurations,services/configuration-service,repositories/*,schemas/configuration,plugins/identity}.ts`
    and the `app.ts` wiring
  - 20 new integration tests
  - the `CLAUDE.md` backend-rules section, and the architecture §5 table
- **Accepted:**
  - Layering: routes (HTTP and schemas only), services (rules), repositories (queries
    only), wired by hand in `app.ts` with no DI container
  - The visibility rule as one pure function, `canRead()`, with 404 rather than 403 so
    private ids can't be probed
  - List ordering: default, system, then newest. Lists use an `{ items }` envelope (room
    for paging later) and omit `body`.
  - Malformed or unknown `X-User-Id` is a 401 rather than a silent fallback to anonymous
- **Changed / rejected:**
  - **Scope moved earlier:** #7's rules need to know the caller, so the identity hook
    (resolving `X-User-Id` to `request.user`) landed here instead of in #14. #14 keeps
    the web user switcher, `/api/users`, and requiring identity on writes.
  - `scope=published` includes the caller's own published configs. The web "Shared"
    group can filter out the caller's own, which keeps the API simple.
- **Verification:**
  - 50 API tests pass against real Postgres (20 new). They cover each scope for
    anonymous, Alice and Bob; private configs hidden as 404s that look the same as
    missing ones; 400/401/404 problems; and OpenAPI paths and the header parameter.
  - **Mutation check:** making `canRead()` always true and dropping the anonymous filter
    made exactly the 3 matching tests fail. Restored afterwards.
  - Ran the API against the dev DB: the default config, the list and a `scope=mine` 401
    behaved as expected, and Swagger shows the new configurations section.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-012 — Create custom configuration endpoint
- **Date:** 2026-11-22
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #8
- **Task:** `POST` a custom configuration: validated, always private and owned by the
  caller, `201` + `Location`, 409 on a duplicate name, 422 on an invalid config.
- **Output kept:**
  - `services/configuration-service.ts` (`create`), repository `insert`,
    `findDatasetFields` and `isUniqueViolation`
  - `schemas/configuration.ts` (strict create request), the `POST` route, and 17 new tests
  - the `CLAUDE.md` rules and the architecture §5 row
- **Accepted:**
  - **400 vs 422 split** (kept from #5): a malformed request or config shape is a 400
    from the route schema. A well-formed config that doesn't fit the dataset's fields is
    a 422 from the service. Both use request-relative error paths.
  - A **strict request object**, so `visibility`, `isDefault` or `ownerId` in the payload
    is a 400. This prevents mass assignment.
  - Duplicate names are caught from the DB unique constraint (SQLSTATE 23505), not
    checked before inserting, so concurrent requests can't race.
- **Changed / rejected:**
  - The issue text says "422 on invalid config". The AI kept 400 for structural problems
    and 422 only for dataset-specific ones, to stay consistent with the convention set in #5.
  - **AI mistake in a test, caught by the test run:** the anonymous-caller test passed
    `undefined`, which triggered the helper's `ALICE` default, so the request wasn't
    anonymous. Fixed by using `null` for anonymous.
- **Verification:**
  - 67 API tests pass against real Postgres (17 new): the create/reopen/hidden flow,
    trimming, 401, 404, 409 (including names with extra spaces, and the same name for
    another user), 400 paths, server-owned fields rejected, 422 paths, rejected configs
    not stored, and the OpenAPI responses.
  - **Mutation check:** skipping semantic validation and disabling the 409 mapping made
    exactly the 3 matching tests fail. Restored afterwards.
  - Ran the API: 201 + `Location`, 409, 422 with a path, and the config reopened. The
    smoke-test row was then deleted from the dev DB.
- **README candidate:** [ ] accepted example  [x] rejected/changed example (400 vs
  422 interpretation of the issue)

### AI-013 — Web API client; load the default configuration on startup
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #9
- **Task:** A typed API client with TanStack Query, loading the default configuration on
  startup, applying it in a `useEffect` (not the ref callback), and loading and error
  states.
- **Output kept:**
  - `apps/web/src/api/{client,queries}.ts` (with 10 unit tests), `components/StatusBar.tsx`,
    `config.ts`, and `map/configure.ts` (moved)
  - the reworked `App.tsx`, the Vite `/api` proxy, and the shared contract
    `packages/config-schema/src/api.ts` (moved from the API)
  - decision D12, and the `CLAUDE.md` web notes
- **Accepted:**
  - **The shared HTTP contract:** response and request schemas moved into the shared
    package. The API re-exports them, and the web uses them as types only. No codegen and
    no duplicated types (D12).
  - The Vite dev proxy instead of CORS
  - A single `ApiError` for problem, HTTP and network failures
  - No retries on 4xx
  - Query keys kept in one factory, ready for invalidation after a save (#13)
  - The table element held in state, so the effect re-runs when either the config or the
    table arrives
- **Changed / rejected:**
  - Two changes after looking at the browser:
    - With the API down, the dev proxy returns **502**, and the first message ("HTTP 502")
      wasn't helpful. 502/503/504 now read "API unavailable … Is it running?"
    - The longer text then wrapped and crowded the header, so the bar shows the short
      title and the full detail on hover.
  - The web TypeScript target was raised from ES2020 to ES2022 (as the type check
    required for `Array.at` in tests). ArcGIS already needs modern browsers.
- **Verification:**
  - Moving the contract kept all 67 API tests passing.
  - 10 web client tests cover URLs, encoding, the header, POST JSON, problem parsing,
    non-problem errors, 502–504, network errors and aborts.
  - Browser, API up: the header shows "Standard view (default)", the table has the seeded
    **7 columns** (proving the config came from the API, not the starter's hard-coded 2),
    and the API log shows the proxied request.
  - Browser, API down: an "API unavailable" banner with Retry, and the map still usable.
    After restarting the API, **Retry** applied the config without a reload.
- **README candidate:** [ ] accepted example  [x] rejected/changed example (UX fix after
  browser testing)

### AI-014 — Configuration picker (Standard / Mine / Shared)
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #10
- **Task:** A grouped picker that applies the chosen configuration, with the selection
  reflected in `?config=`.
- **Output kept:**
  - `apps/web/src/features/configurations/{group,url,ConfigurationPicker}` and their tests
  - `identity/useCurrentUser.ts` (a stub until #14)
  - new query hooks (`useConfigurationList`, `useConfiguration`), and the reworked
    `App.tsx` and `StatusBar`
  - 19 new web tests, React Testing Library + jsdom, and the `CLAUDE.md` notes
- **Accepted:**
  - One `scope=all` request grouped in the browser by a pure `groupConfigurations()`,
    instead of three requests
  - A native `<select>` with `<optgroup>` (accessible by default)
  - URL sync **both ways** (pushState, popstate, reload), with the default represented
    by no param
  - `keepPreviousData`, so switching doesn't flash the map unstyled
  - The user id included in query keys, since visibility depends on the caller
- **Changed / rejected:**
  - **Scope boundary with #16:** the issue said the id is "reflected in ?config=". The AI
    also made reload and Back/Forward read it, because a reflected param that's ignored
    on reload would be broken. #16 keeps the copy-link button and the friendly
    not-found message for private links.
  - "My configurations" stays empty until #14 adds a user switcher. Identity is read
    only through one hook, so #14 is a one-file change on the web side.
- **Verification:**
  - 29 web tests pass (19 new): grouping rules, URL read/write, and the picker's groups,
    owner labels, change events, loading, error and off-list values.
  - Browser, with 3 temporary rows in the dev DB (two published, one private):
    - as anonymous: Standard + Shared, and the private row hidden
    - choosing "Tall trees by Bob": map coloured by Height, legend updated, table showing
      its 2 columns in order, and `?config=` set
    - reload kept it, and Back/Forward switched the map and picker together
    - choosing the default restored 7 columns and cleared the param
    - no console errors
  - The temporary rows were deleted afterwards.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-015 — Symbology editor with live preview
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #11
- **Task:** An editor for the colour and size ramps (numeric field pickers from
  `layer.fields`, an editable stops table) that previews unsaved changes on the map.
- **Output kept:**
  - `apps/web/src/features/editor/{EditorPanel,SymbologyEditor,RampEditor,ramps,useDraft}`,
    `map/fields.ts` and `hooks/useDebouncedValue.ts`
  - the `App.tsx` wiring and styles
  - 26 new tests, the decision D12 revision, and the `CLAUDE.md` editor notes
- **Accepted:**
  - A **draft** separate from the saved config, with Reset and confirmation before
    discarding (picking another config, closing, or leaving the page)
  - **Live preview, debounced and only while valid:** an invalid draft keeps the last
    valid styling instead of feeding bad stops to ArcGIS
  - **The same validator as the API** in the browser. `layer.fields` types are converted
    to REST names so "numeric" means the same thing on both sides.
  - New or changed fields fit their stops to the field's real min and max (an ArcGIS
    statistics query), and slow lookups for a field the user has left are ignored
  - Pure ramp helpers (`ramps.ts`) and functional updates
- **Changed / rejected:**
  - **Revised D12:** in #9 the web used the contract as types only. Inline validation
    needs Zod at runtime. Measured cost: about 28 KB gzipped (about 0.6% of the app's
    JS), accepted.
  - Two problems found only in the browser:
    - At the narrow width the editor creates, the ArcGIS legend's `<arcgis-expand>` (mode
      "auto") switched to a full-screen drawer covering the map. Pinned to
      `mode="floating"`.
    - Lint (react-hooks 7) rejected `setState` inside an effect for the preview. Replaced
      with applying `configure()` directly when the debounced draft is valid, so no
      preview state is needed.
  - Fixed a too-narrow `getRange` type in a test helper that `tsc` caught.
- **Verification:**
  - 55 web tests pass (26 new): ramp maths, the JS → REST field type mapping (agrees with
    the server on numeric fields), `useDraft` (dirty tracking, reset, base change), and
    `RampEditor` (on/off, field switch, ignoring a stale range lookup, stop editing,
    limits, inline errors).
  - In the browser at 1440×900 against the real API and layer:
    - switching colour to Height fitted the stops to **1–132** and recoloured the map
      live, with "unsaved changes" shown
    - an invalid stop showed "Stop values must be strictly ascending", and the **map
      kept the last valid stops**
    - turning size off previewed colour only
    - **Reset** restored the saved styling
    - no console errors
- **README candidate:** [ ] accepted example  [x] rejected/changed example (D12
  revision with a measured cost)

### AI-016 — Attribute table editor (show/hide + reorder)
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #12
- **Task:** A checklist of fields with up/down reordering, and a live table preview.
- **Output kept:**
  - `apps/web/src/features/editor/{TableEditor.tsx,columns.ts}` and their tests
  - the `EditorPanel` wiring, styles, and the `CLAUDE.md` note
- **Accepted:**
  - It edits the config's own model directly (`columns` = the ordered list of visible
    fields), with no parallel UI state to keep in sync
  - Visible columns first, in table order, then hidden fields in layer order
  - Ticking appends to the end, and "Show all" keeps the current order
  - A filter box, because 56 fields is too many to scroll
  - Rows **keyed by field name**, so the moved row keeps its DOM node and keyboard focus
    stays on the ↑/↓ button
  - The same draft, preview and validation path as #11, so hiding every column shows
    the API's own "At least one column must be shown"
- **Changed / rejected:** Drag-and-drop reordering was left out on purpose. Buttons are
  keyboard-accessible with no library. It's noted as an extension on top of the same
  `moveColumn()`.
- **Verification:**
  - 75 web tests pass (20 new): ordering, labels with aliases, unavailable columns,
    show/hide idempotence, clamped moves, immutability, show-all order, filtering, a
    **focus-retention** test, and inline messages.
  - In the browser at 1440×900:
    - keyboard: a click plus two Enter presses moved Height from 5th to 2nd, **focus
      stayed on the button**, and the live table reordered
    - filtering "stat" showed only Status, and ticking it added it at the end
    - unticking Sci_Name removed it from the table
    - hiding everything showed the error while the **table kept its last valid layout**
    - Reset restored the 7 saved columns, with no console errors
- **README candidate:** [ ] accepted example  [x] rejected/changed example (no
  drag-and-drop, on purpose)

### AI-017 — "Save as…" dialog
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #13
- **Task:** Save the edited draft as a named configuration, show server 409/422 errors
  next to the fields, then make the new config active and refresh the lists.
- **Output kept:**
  - `features/editor/{SaveDialog.tsx,saveErrors.ts}`, `useCreateConfiguration` in
    `api/queries.ts`, and localStorage identity in `identity/useCurrentUser.ts`
  - the "Save as…" button in `EditorPanel` and the `App.tsx` save flow
  - 16 new tests, and the `CLAUDE.md` notes
- **Accepted:**
  - **Save as only** (a new private config), with no overwrite, because configurations
    are immutable (D6)
  - A pure mapping from problem+json paths to form fields: 409 and `body.name` under
    Name, configuration paths and 401 as general errors
  - After saving: seed the detail cache, invalidate every list, select the new id, and
    reset the draft
  - A native `<dialog>` + `showModal()`, which is modal, traps focus and handles Escape
- **Changed / rejected:**
  - **Scope moved earlier:** saving needs an identity, so `useCurrentUserId()` now reads
    a localStorage id (#14's issue already specified localStorage). #14 keeps the
    switcher UI and `/api/users`. Until then, the dialog explains that a user is needed
    instead of failing with a 401.
  - **Found in the browser:** the suggested name wasn't selected when the dialog opened,
    so typing appended to "Standard view (copy)" instead of replacing it. Now the name
    is focused and selected (with a test).
  - Escape didn't close the dialog during testing, because the test had opened it with
    a scripted `.click()`. Chrome ignores Escape on a dialog opened without user
    activation. With a real click it works, so it was a test artefact, not a code bug.
    It's documented in CLAUDE.md for future scripted tests.
  - `tsc` caught a too-narrow mock type in a test helper.
- **Verification:**
  - 91 web tests pass (16 new): the error mapping (409, 400 fields, 422, 401, network),
    the dialog (prefill, select-all, trimming, the required name, a 409 then a retry,
    disabled while saving, blocked when anonymous, cancel), and localStorage identity,
    including other tabs.
  - In the browser at 1440×900:
    - anonymous: a modal dialog with "Choose a user" and Save disabled
    - as Alice: changed the colour to Height, then **Save as** → URL `?config=<new id>`,
      the picker shows it under **My configurations**, the editor has no changes, the map
      stays on Height, and the description shows
    - saving again with the same name → the API's 409 message under Name, with
      `aria-invalid`
  - The test row was deleted from the dev DB, and the localStorage user cleared.
- **README candidate:** [x] accepted example (Save as over immutable configs)
  [x] rejected/changed example (the select-all UX fix found by testing)

### AI-018 — Stub identity: "Viewing as" user switcher
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #14
- **Task:** A user switcher + X-User-Id plugin (401 if unknown on writes), persisted in
  localStorage, clearly documented as not secure. Most of the plumbing had already landed
  in #7 (the header hook), #8 (writes require a user) and #13 (localStorage). This PR
  completes it.
- **Output kept:**
  - API: `routes/users.ts` (`GET /api/users`, `GET /api/me`), `userRepository.list()`,
    the shared `User`/`UserList`/`Me` schemas, an "identity" OpenAPI tag, and 5 tests
  - Web: `identity/{UserSwitcher.tsx,switching.ts}`, `useUsers`, `api.listUsers`, the
    `StatusBar` trailing slot, the `App.tsx` wiring, and 8 tests
  - the `CLAUDE.md` and architecture §5 rows
- **Accepted:**
  - The switcher sits in the header with a visible **"demo, not secure"** badge and a
    tooltip. The API docs tag the endpoints "Stub identity … NOT authentication".
  - **Switching to a user who can't see the active private config falls back to the
    default** (a pure `isVisibleTo()`), rather than showing a 404
  - A **stale stored id is cleared**. The API deliberately 401s unknown ids (#7), so
    without this a DB reset would break every request.
- **Changed / rejected:** Nothing rejected. The original issue scope had mostly been
  delivered earlier (see #7, #13), which is recorded in those PRs.
- **Verification:**
  - API: 72 tests (5 new). Web: 98 tests (8 new), covering the switcher options and
    change events, the not-secure note, `isVisibleTo` and `listUsers`.
  - In the browser at 1440×900:
    - switched to Alice, saved a private configuration, and it appeared in "My
      configurations"
    - **switching to Bob while it was on screen** fell back to the default (URL cleared,
      no error), and it wasn't in his list
    - switching back to Alice listed it again
    - a **stale stored id** was cleared on reload: Anonymous, default config, no error
  - The test row was deleted from the dev DB.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-019 — Publish (sharing)
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #15
- **Task:** `POST /api/configurations/:id/publish` (owner only, 403 otherwise,
  idempotent, sets `published_at`) and a Publish button with a published badge.
- **Output kept:**
  - API: repository `publish()`, service `publish()` with a status table, the `forbidden()`
    problem helper, the route, and 9 tests
  - Web: `api.publishConfiguration`, `usePublishConfiguration`, `PublishControl`, header
    wiring, and 8 tests
  - the `CLAUDE.md` and architecture §5 updates, and decision D6 refined
- **Accepted:**
  - **The guarded UPDATE as the source of truth** (`WHERE id AND owner_id = caller AND
    visibility = 'private'`), so concurrent publishes are race-free. Only when nothing
    matched does the service re-read to pick 404/403/200.
  - Status choices: **404** when the caller can't see it (existence not revealed),
    **403** when they can but don't own it (with distinct wording for system configs),
    and **200 idempotent**, keeping the original `publishedAt`
  - **No unpublish** (one-way), so shared configs can't vanish from under other users.
    D6 is refined to "the body is immutable, and the only state change is publish".
  - A confirmation before publishing in the UI, since it can't be undone
- **Changed / rejected:** Nothing rejected. One decision recorded: "Publish" acts on the
  **saved** configuration, not on unsaved editor changes. Saving first is the "Save as"
  flow from #13.
- **Verification:**
  - API: 81 tests (9 new). They cover publishing, the visibility change for Bob and
    anonymous users, idempotence, and 401/404/403(published)/403(system)/400.
  - **Mutation check:** removing the owner condition from the UPDATE made the "others'
    private → 404" test fail. Restored afterwards.
  - Web: 106 tests (8 new). They cover the owner/non-owner/anonymous/system states, the
    confirm and cancel paths, the badge tooltip, the disabled state and API errors, and
    the client POST.
  - In the browser at 1440×900:
    - Alice: a "private" badge and **Publish…**; the confirmation message was correct;
      after publishing, a **published** badge and the picker showing "(published)"
    - **switching to Bob:** it's under **Shared … by Alice**, still applied (coloured by
      Height), with a "Published by Alice" tooltip and no Publish button. This survived
      a reload.
  - The native `confirm()` was auto-accepted in the page for the browser test, since the
    tool can't click native dialogs. The wording and the cancel path are covered by unit
    tests.
  - The test row was deleted from the dev DB.
- **README candidate:** [x] accepted example (guarded UPDATE for race-free publish)
  [ ] rejected/changed example

### AI-020 — Share links and unavailable-link handling
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #16
- **Task:** A `?config=<id>` deep link plus a copy button. Opening the link as another
  user loads the published config, and private links show a not-found message.
- **Output kept:**
  - `features/configurations/{share.ts,ShareControl.tsx,UnavailableLinkNotice.tsx}` and
    their tests
  - the `App.tsx` fallback logic, styles, and the `CLAUDE.md` notes
- **Accepted:**
  - The deep link itself already worked from #10. This PR adds **Copy link** (the
    clipboard API, a "Link copied" confirmation, and a manual-copy field if the
    clipboard is blocked).
  - Copy link is **disabled for private configs**, with the reason given: only the owner
    could open such a link.
  - **Unavailable link → the standard view + a notice** instead of an unstyled map and a
    bare error. 404 and 400 count as unavailable. 5xx and network errors keep the
    Retry path.
  - The wording ("may be private, or the link may be wrong") **doesn't reveal existence**,
    consistent with the API's 404-not-403. Anonymous users get a "choose your user in
    'Viewing as'" hint.
  - Switching to the owner on a private link loads it, because query keys include the user.
- **Changed / rejected:** Nothing rejected. Two found-in-testing notes:
  - the page's accessibility snapshot lagged after navigation, so a click was made by
    on-screen position instead
  - the copy really wrote to the OS clipboard, but the browser didn't allow reading it
    back, so the exact URL is asserted in unit tests instead
- **Verification:**
  - 117 web tests (11 new): share URL rules (the default uses the plain URL; the hash is
    dropped), shareability, the unavailable-link classification (404/400 yes;
    502/network no), the copy flow with a timed confirmation, private-disabled, the
    clipboard-failure fallback, and the notice wording and dismiss.
  - In the browser at 1440×900:
    - a link to a **deleted** config → notice + standard view
    - Alice → **Copy link** → "Link copied"
    - **Bob opening the published link** → loaded under Shared
    - **Bob opening Alice's private link** → notice + standard view
    - **switching to Alice** on that link → it loaded, with Copy link disabled
    - a **malformed id** → notice, and **Show standard view** cleared the link
  - The test rows were deleted, and the localStorage user cleared.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-021 — README, up-to-date architecture doc and exported diagrams
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #17
- **Task:** Export the architecture diagram and write the README with every section the
  brief requires.
- **Output kept:**
  - `README.md` (rewritten)
  - `docs/architecture.md` (brought up to date with the build)
  - `docs/diagrams/*.svg` (4 diagrams) + `docs/diagrams/README.md`
- **Accepted:**
  - The README is structured around the brief: a requirement → how-it's-met table, then
    architecture, setup, a two-minute walkthrough, API, changes to the starter,
    assumptions and trade-offs (pointing to the decision log), limitations,
    improvements, testing and CI, and how it was built.
  - The architecture doc is updated to match the build: the status, the system diagram
    (shared contract, identity, live preview), the folder layout, the constraints, a
    correct 422 example with request-relative paths, the unavailable-link branch in the
    first-load flow, and the frontend and quality sections.
- **Changed / rejected:**
  - **Found when rendering the diagrams:**
    - the system diagram (left-to-right) was too wide to read, so it's now top-to-bottom
    - long subgraph titles were clipped, so they're shortened and the details moved into
      nodes
    - "&" showed literally as `&amp;`, so it's reworded as "and"
    - the exported system SVG **wasn't valid XML** (Mermaid writes `<br>` inside
      foreignObject), so it would have shown as a broken image on GitHub. Fixed to
      `<br/>` and documented in `docs/diagrams/README.md`.
  - The AI's draft README said "`corepack enable`" for pnpm. That's wrong for Node 26,
    which no longer bundles corepack (as found in #1), so it was corrected to
    `npm i -g pnpm@12`.
  - The AI's first edit cross-referenced the Dependabot policy to "D12". It was #34, and
    the reference was corrected.
- **Verification:**
  - Every relative link and anchor in the README and the architecture doc resolves
    (scripted check).
  - Every `pnpm` command the README mentions exists in `package.json`.
  - All 4 Mermaid blocks render with Mermaid 11.4.1, all 4 SVGs parse as XML, and they
    display as plain `<img>` elements (as on GitHub).
  - The test counts (30 + 81 + 117 = 228) and version claims (Vite 8, TS 6.0, ArcGIS
    5.1.27) were checked against the repo.
  - Not yet verified: a fresh-clone setup following the README word for word. That's #19.
- **README candidate:** [ ] accepted example  [x] rejected/changed example (invalid
  SVG found by rendering, not by reading)

### AI-022 — README AI usage disclosure
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #18
- **Task:** Write the README's AI usage disclosure from this log: tools, what for, one
  accepted suggestion, one rejected or changed one, and how the work was verified.
- **Output kept:** the README's "AI usage disclosure" section, and this log's summary block.
- **Accepted:** The AI drafted the section from the log's flagged candidates and chose the
  examples: the **shared Zod contract** (accepted), and **SQLite → PostgreSQL**
  (rejected), plus the review-every-PR decision. I had left that choice to the AI.
- **Changed / rejected:** Nothing yet. It's in my PR review.
- **Verification:** each factual claim was checked against the repo and this log:
  - 20 merged PRs; 228 tests
  - the entry ids cited for each mistake (AI-010, 012, 013, 015, 017, 021)
  - the AI offering to merge its own PRs (AI-002), and the 28 KB cost (D12)
  - links and anchors resolve
- **README candidate:** n/a

### AI-023 — Fresh-clone review and final tidy-up
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #19
- **Task:** Reset the local DB, clone the repo fresh from GitHub, follow the README word
  for word, fix any gaps, and tidy the repo for submission.
- **Output kept:**
  - README fixes (prerequisites, expected `.env` notice, first-load time, clipboard
    fallback)
  - the AGENTS.md step-7 correction
  - board statuses fixed (21 closed issues → Done)
- **Accepted:** the clean-room procedure:
  - `docker compose down -v` (the local DB held only the seeded default)
  - `gh repo clone` into a temporary folder (no `node_modules`, `.env` or cache)
  - then exactly `pnpm install` → `db:up` → `db:setup` → `dev`
  - the README walkthrough in a browser (Anonymous → Alice edits, Save as, Publish,
    Copy link → Bob sees it under Shared and opens the link)
  - Swagger, `pnpm test`, `pnpm check`, `pnpm build`
- **Changed / rejected:** Nothing rejected. **Gaps found** and fixed in the README:
  1. the API logs `../../.env not found. Continuing without it.`, which is harmless but
     looked like an error
  2. the first load on a fresh clone took about 40 s, not "about 20 s"
  3. "Docker" was too vague: it needs to be running, with `docker` and Compose v2 on the
     PATH (Docker Desktop's CLI wasn't on PATH on this Mac at first), and ports
     5173/3000/5432 free
  4. Copy link showed its manual-copy box when the browser blocked the clipboard. It's
     expected, and now described.

  Also found: **the board's "closed → Done" automation was never on**, so 21 finished
  issues were stuck in "In Review". They were moved to Done, and AGENTS.md now says to do
  it by hand.
- **Verification (all from the fresh clone):**
  - install 2.6 s (warm pnpm cache)
  - the DB started empty (0 tables), and `db:setup` created everything
  - every walkthrough step behaved as the README says, with no console errors
  - Swagger listed exactly the README's 7 endpoints
  - **228/228 tests** pass, `pnpm check` is clean, and `pnpm build` succeeds
  - `git status` stayed clean
  - CI is green on `main`. No open PRs and no stray branches.
  - The walkthrough's test row was deleted afterwards, and the container re-pointed at
    the main checkout.
- **README candidate:** n/a

### AI-024 — One-command Docker run
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #55
- **Task:** Let reviewers run everything with only Docker (`docker compose up`), without
  Node 22.18+ or pnpm 12, and keep the dev workflow unchanged.
- **Output kept:**
  - `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf` and `.dockerignore`
  - the new `migrate`, `api` and `web` services in `docker-compose.yml`
  - a CI `docker` job (build, start, smoke test through nginx)
  - README quick start, `.env.example`, `CLAUDE.md` and architecture notes
- **Accepted:**
  - **One origin through nginx** (`/api`, `/docs`, `/health` proxied), matching Vite's dev
    proxy, so there's no CORS in any setup and the API needs no published port
  - **Migrations as a one-shot `migrate` service** that the API waits for
    (`service_completed_successfully`), keeping "migrations are an explicit step" rather
    than running them on API start
  - The API image runs the TS source directly (D11, no build). The web image is a Vite
    build served by nginx with immutable caching for hashed assets and an SPA fallback.
    Both have healthchecks, so `docker compose up --wait` and CI know when they're ready.
  - **A CI smoke job**, so the reviewer path can't silently break
- **Changed / rejected:**
  - **AI mistake, caught by running the smoke script locally first:** it pulled the new
    config's id with a greedy `sed` that matched the *owner's* `"id"`, so publish got a
    404. Switched to `jq -r .id`.
  - "Run the API and web in Docker Compose" moved from the README's *Further
    improvements* to done.
- **Verification:**
  - `docker compose config` is valid. Images built in about 34 s (api 320 MB, web
    120 MB). `docker compose up -d --wait` was healthy in about 12 s, and `migrate`
    exited 0.
  - Browser at http://localhost:8080:
    - the default loaded (7 columns), and `/health` reported the database OK
    - `/docs` Swagger listed all 8 operations, with no failed assets
    - create (201 + Location) and publish (200) as Alice went **through the proxy**
    - the **deep link served by nginx** opened it for Bob under Shared
    - no console errors
  - The CI smoke script ran locally and passed after the `jq` fix.
  - Test rows were deleted and the app containers removed. The user's own "Live_Top"
    configs in the local DB were left untouched.
- **README candidate:** [ ] accepted example  [ ] rejected/changed example

### AI-025 — README reviewer quick start with screenshots
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #56
- **Task:** A short quick start and 3–4 screenshots near the top of the README, so
  reviewers see the app working within the first screen.
- **Output kept:** a "Reviewer quick start" section (the Docker one-liner + a 2×2 captioned
  screenshot grid with descriptive alt text) and `docs/screenshots/1–4-*.jpg` (800×500,
  43–52 KB each)
- **Accepted:** the four shots tell the requirements as a story: default → edit with live
  preview → Save as → shared with Bob. Captured from the **Docker stack** (#55), so they
  show exactly what a reviewer will run.
- **Changed / rejected:** Nothing rejected. Screenshots are limited to 800 px wide by the
  capture tool. I judged them legible, so I didn't build a higher-resolution pipeline.
  The data shown was created for the shots and deleted afterwards.
- **Verification:**
  - Rendered the README through **GitHub's own Markdown API** (`POST /markdown`, gfm) and
    viewed it at GitHub's content width: the grid lays out 2×2, all 4 images load, and
    the captions read correctly.
  - All links and anchors resolve.
- **README candidate:** n/a

### AI-026 — Committed OpenAPI spec with a CI drift check
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #58
- **Task:** Commit the OpenAPI spec so the API can be read on GitHub without running it,
  and fail CI if it drifts from the code.
- **Output kept:**
  - `apps/api/src/scripts/openapi.ts` and the `pnpm openapi:generate` scripts
  - `docs/openapi.json` (OpenAPI 3.1, 7 paths, about 55 KB), ignored by Prettier
  - a CI step, "OpenAPI spec up to date"
  - the README API-section link and a `CLAUDE.md` note
- **Accepted:**
  - **Generated from the real app** (`buildApp()` + `app.swagger()`): the same route
    schemas that validate requests and serve `/docs`, so it's not a second source of truth
  - It needs **no database**, since the pg pool only connects on its first query
  - The CI check follows the same pattern as the migration drift check
- **Changed / rejected:**
  - `tsc` caught that `app.swagger()` is typed as "Swagger 2 or OpenAPI 3", so the spec
    is narrowed before reading `openapi`.
  - The duplicate `…Input` component schemas (the known nit from #5) are more visible in a
    committed file. The type provider has no option to turn them off, because input and
    output schemas can differ. Post-processing the spec was judged out of scope, so this
    is noted rather than fixed.
- **Verification:**
  - The generator is **deterministic**: two runs give byte-identical output, the second
    with Postgres stopped.
  - The spec has all 7 paths, the shared component schemas, the `x-user-id` header, and
    every documented status (e.g. publish: 200/400/401/403/404).
  - **Drift check proven:** changing one route summary made `git diff` non-empty (CI
    would fail). Reverting made it pass again.
- **README candidate:** n/a

### AI-027 — Sharing mechanism proposal (README)
- **Date:** 2026-11-23
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** #57
- **Task:** The brief asks to *propose* the sharing mechanism. Write it up as one
  dedicated section.
- **Output kept:**
  - a README section, "Sharing mechanism (proposal)": what it is, how it works for users
    (with the existing create → publish → share diagram), a rules table, why, safety
    choices, an alternatives table, and how it would evolve
  - a Contents link; the trade-offs bullet shortened to a pointer
  - decision D5 links back to the section
- **Accepted:** The plan (location and outline) was proposed first and approved by me
  before writing. It goes in the README, where reviewers look, with the depth in
  `docs/architecture.md`.
- **Changed / rejected:** Claims were checked against the code, which tightened two of
  them:
  - "Duplicate into my configurations" was listed as a follow-up, but it's **already
    possible** (open a shared config → Edit → Save as…). It's now described as such,
    with a one-click shortcut as the follow-up.
  - "Unlisted links are a one-line migration" understated the work. Checking
    `canRead()` and the list filter showed the existing rules already fit an unlisted
    state, and that the real work is an endpoint and a button. The text now says exactly
    that.
- **Verification:**
  - All links and anchors resolve (README ↔ architecture D5).
  - Rendered through **GitHub's Markdown API** at GitHub's width: both tables lay out,
    the diagram loads, and both links into the section resolve.
- **README candidate:** n/a

### AI-028 — Pre-submission documentation refresh
- **Date:** 2026-11-24
- **Tool / model:** Claude Code (Claude Opus 5.5, desktop app)
- **Issue / PR:** part of #19
- **Task:** I asked for a final review of the docs against the brief. Fix what had gone
  stale.
- **Output kept:** README, `docs/architecture.md` and this log's summary, updated.
- **Accepted:** The review checked every brief requirement and deliverable (all met,
  including 12 "Extension" comments in the code) and found text made stale by later
  PRs:
  - **wrong counts in the AI disclosure:** "21 entries" (now 28) and "about 20 PRs"
    (now 27)
  - **CI described without the two newest checks:** OpenAPI drift (#58) and the Docker
    smoke test (#55), in the README's *Testing and CI* and *How I verified*, the
    architecture doc and this log's summary
  - ***Further improvements* contradicted the sharing proposal (#57):** "one-line
    migration" and "duplicate to my configurations" as future work
  - minor: the `docs/` layout line, and the `pnpm check` table row
- **Changed / rejected:** Nothing rejected. The counts include this PR and this entry,
  so they're correct once merged.
- **Verification:**
  - Counts checked against GitHub (26 merged PRs + this one) and this log (27 entries +
    this one).
  - The CI claims were checked against `.github/workflows/ci.yml`.
  - A search confirmed no stale phrases remain.
  - All links and anchors resolve.
- **README candidate:** n/a
