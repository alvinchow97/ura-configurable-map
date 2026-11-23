# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this repo is

A take-home assignment: add **saved display configurations** to a starter map app. The
configurations control map symbology and attribute-table columns, are stored through a
backend API, have one seeded default, can be created by users, and can be published
for sharing. The brief is in `../Fullstack Assignment - Symbologies.docx` (outside the
repo). Deadline: **27 Nov 2026, 18:00 SGT**.

The target design is in `docs/architecture.md` (diagrams, data model, API, decision log
D1–D9) and the planned work is in `docs/backlog.md`. Read them before structural changes.
When you depart from a decision, update the decision log in the same PR.

## Current state vs. target

pnpm monorepo (Node >= 22.18, pnpm 12 pinned via `packageManager`):
- `apps/web`: the starter (Vite 8 + React 19 + TS). It loads its configuration from the
  API (#9) through a typed client (`src/api/client.ts`) and TanStack Query hooks
  (`src/api/queries.ts`). In dev, Vite proxies `/api` to the API (`vite.config.ts`, using
  `API_PORT`), so there's no CORS. `VITE_API_BASE_URL` points the app at another origin.
- `apps/api`: Fastify 5 + Zod (`fastify-type-provider-zod`) on PostgreSQL. **Scaffold
  working** (#5): `/health` (with a DB check), OpenAPI 3.1 + Swagger UI at `/docs`
  (`/docs/json`), and RFC 7807 errors. Drizzle schema, migrations and seed added in #6. Read endpoints in #7, create in #8, publish in #15.
  **Runs on Node's native TypeScript type stripping**: no build step and no tsx
  (`node --watch src/server.ts`). Its tsconfig therefore enforces `erasableSyntaxOnly`
  (no enums or parameter properties) and `verbatimModuleSyntax` (use `import type`).
- `packages/config-schema`: the shared Zod `Configuration` schema, the single source of
  truth for TS types, API validation and OpenAPI. **Working** (#4). Consumed as
  TypeScript source (`exports` → `src/index.ts`, no build step). Workspace imports use
  explicit `.ts` extensions (`allowImportingTsExtensions` in the base tsconfig).

Tests use **Vitest**. `pnpm test` runs each package's `test` script if it has one.
- `apps/web`: unit tests, plus component tests with React Testing Library. Put
  `// @vitest-environment jsdom` at the top of `*.test.tsx`. ArcGIS isn't rendered in
  tests, so keep logic in pure functions and plain components.
- `packages/config-schema`: unit tests.
- `apps/api`: integration tests that call `buildApp()` and `app.inject()` against a
  **real Postgres** (`TEST_DATABASE_URL`, defaulting to the compose `configmap_test`
  database). Run `pnpm db:up` first. CI provides its own Postgres service.

## Commands

Run from the repo root.

```bash
pnpm install
pnpm dev              # web (Vite, :5173) + API (:3000, /docs) in parallel
pnpm dev:web          # web only
pnpm dev:api          # API only (node --watch; loads ../../.env if present)
pnpm build            # build every package that has a build script
pnpm typecheck        # tsc in every package
pnpm test             # each package's test script (--if-present)
pnpm lint             # ESLint flat config (eslint.config.js), whole repo
pnpm format           # Prettier write (format:check to verify)
pnpm check            # typecheck + lint + format:check: run before every push
pnpm --filter @configurable-map/web <script>   # run one package's script
pnpm --filter @configurable-map/api exec vitest run -t "health"   # run a single test by name

pnpm db:up            # start Postgres 16 (docker compose) and wait until healthy
pnpm db:down          # stop it; data is kept in the configurable-map_pgdata volume
pnpm db:reset         # delete the volume and start fresh (reruns docker/postgres/init)
pnpm db:psql          # psql shell into the dev database
pnpm db:logs
pnpm db:setup         # apply migrations + seed (idempotent): run after db:up / db:reset
pnpm db:migrate       # apply pending SQL migrations only
pnpm db:seed          # demo users, dataset field snapshot, default config (idempotent)
pnpm db:generate      # after editing apps/api/src/db/schema.ts: writes a new SQL migration
```

**Full stack in Docker** (#55): `docker compose up --build` → http://localhost:8080.
- It runs `postgres`, then `migrate` (a one-shot `node src/scripts/db.ts setup`), then
  `api` (no published port), then `web` (nginx serving the Vite build).
- nginx (`apps/web/nginx.conf`) proxies `/api`, `/docs` and `/health` to `api:3000`, so
  it's one origin with no CORS.
- The images are `apps/api/Dockerfile` (it runs the TS source, with no build) and
  `apps/web/Dockerfile`. Both use the repo root as their build context.
- CI's `docker` job builds the images and smoke-tests through nginx. **If you add a
  workspace package, copy its `package.json` in both Dockerfiles**, or the frozen
  install fails.
- `pnpm db:up` still starts only `postgres`.

Database: `docker-compose.yml`'s `postgres` service is bound to `127.0.0.1:${POSTGRES_PORT:-5432}`.
Every variable has a default, so `.env` is optional (see `.env.example` for `DATABASE_URL`,
`TEST_DATABASE_URL` and `API_PORT`). Two databases exist: `configmap` (dev) and
`configmap_test` (integration tests), the second created by `docker/postgres/init/` on
first volume creation.

Schema and migrations (Drizzle ORM, `apps/api/src/db/`):
- `schema.ts` is the source of truth. `pnpm db:generate` writes reviewed SQL into
  `apps/api/drizzle/`, which is committed. **Never hand-edit or reformat generated
  files** (Prettier ignores them). CI fails if `schema.ts` and the committed migrations
  drift apart.
- Rules live in **database constraints**, not only in code: one default per dataset
  (partial unique index), system ⇔ no owner, only system can be default,
  `published_at` ⇔ published, and names unique per owner+dataset (`NULLS NOT DISTINCT`,
  so system names are unique too). The service layer should translate their violations
  into 409/422 problems.
- Migrations are an explicit step (`db:migrate`), not run on API startup.
- Seed (`src/db/seed/`):
  - users **Alice** `11111111-1111-4111-8111-111111111111` and **Bob**
    `22222222-2222-4222-8222-222222222222`, with fixed ids for `X-User-Id`
  - dataset `landscape-trees`, with its 56-field snapshot in `landscape-trees.fields.json`
  - the default system config **"Standard view"**
- Test files share `configmap_test` and run sequentially. `test/helpers/db.ts`
  `createTestDb()` drops and re-migrates it.

Tooling notes:
- TypeScript's version comes from the `catalog:` in `pnpm-workspace.yaml` (`~6.0.x`). It
  must stay below 6.1 because typescript-eslint doesn't support newer versions, and
  Dependabot ignores TypeScript >= 6.1. TypeScript 6 turns on
  `noUncheckedSideEffectImports`: `apps/web/src/vite-env.d.ts` (the `vite/client` types) is
  what lets `import "./index.css"` typecheck.
- Dependabot (`.github/dependabot.yml`) groups all minor and patch updates into one PR and
  always groups `@arcgis/*` (and `vite` + `@vitejs/*`) together. Other majors arrive as separate PRs. Merge a
  Dependabot PR only when its CI is green.
- pnpm 12 **fails the install** when a dependency's install script is neither allowed nor
  denied. Record new ones in `allowBuilds` in `pnpm-workspace.yaml` with
  `pnpm approve-builds <pkg>` or `'!<pkg>'`.
- Prettier ignores `*.md`, to keep the hand-written line wrapping in docs.
- CI (`.github/workflows/ci.yml`) runs install → typecheck → lint → format → test → build on
  every PR and on pushes to main, on the Node version in `.nvmrc`. It provides a Postgres
  16 service and sets `TEST_DATABASE_URL`, so integration tests need no extra wiring.
  Actions are pinned to commit SHAs, and Dependabot bumps them.
- Vite 8 bundles with **Rolldown** (Rust): `vite build` takes about 1s and peaks at about 1.4 GB,
  mostly native memory. CI still sets `NODE_OPTIONS=--max-old-space-size=4096` on the build
  step, from the Vite 6/Rollup days when the ArcGIS bundle hit Node's default heap. It's
  probably unnecessary now.
- The **first** `pnpm dev` load after a dependency change can show a blank map for about
  20s while Vite pre-bundles the ArcGIS SDK. Wait before assuming it's broken.
- `vite` and `@vitejs/plugin-react` must move together (plugin-react 6 needs Vite 8).
  Dependabot groups them.

## Architecture: what needs several files to understand

- **Map data never goes through our backend.** `apps/web/src/App.tsx` builds a `FeatureLayer`
  directly against Esri's public Landscape_Trees FeatureServer (1,148 points). Field
  names such as `Leaf_Area`, `Leaf_Bmass`, `Height` and `C_Storage` come from that
  service (`<FEATURE_LAYER_URL>?f=json`). The API stores only configurations.
- **`packages/config-schema` is the contract.** `Configuration` = `symbolConfig`
  (optional `size` / `color`, each a numeric `field` + `stops`) + `tableConfig.columns`.
  - Validation has two layers:
    - `configurationSchema` is **structural**: strict objects, 2–10 strictly ascending
      stops, `#rrggbb` colours, sizes 1–64 px, unique non-empty columns.
    - `createConfigurationSchema(fields)` adds **semantic** rules against the dataset's
      field snapshot: fields must exist, and ramp fields must be numeric (not OID or date).
  - `validateConfiguration()` and `formatIssues()` return `{ path: "a.b[1].c", message }`
    issues, used for both API 422 responses and the web editor's inline errors.
  - `src/api.ts` there is the **HTTP contract**: request and response DTOs, `Problem`,
    `VISIBILITIES` and `LIST_SCOPES`. The API validates against it and generates OpenAPI
    from it (re-exported in `apps/api/src/schemas`), and the web uses the same types.
  - `apps/web` uses the DTOs as types only (responses aren't re-validated), but the
    **editor runs `validateConfiguration()`**, the same rules as the API, so Zod is in
    the bundle (about 28 KB gzipped; decision D12).
- **`apps/web/src/map/configure.ts` holds `configure(layer, table, config)`**, the
  starter's helper, which needs ArcGIS. It applies a config:
  - size and colour become ArcGIS visual variables on a `UniqueValueRenderer` with no
    unique values, which in practice acts like a simple renderer
  - columns become a `TableTemplate`, so **array order = column order** and **a field
    not in the list is hidden**
  - Keep this shape as schema **v1** (decision D7) so the provided helper keeps working.
    Extend it through `schemaVersion`, don't change it silently.
- **Which config is active** (`App.tsx`): `?config=<id>` if present, otherwise the
  dataset default. **If the link can't be opened** (a 404 for missing or others' private
  configs, or a 400 for a malformed id; `share.ts` `isUnavailableLink`), the default is
  shown with `UnavailableLinkNotice`. The wording doesn't reveal whether the config
  exists. Outages (5xx/network) still use the error + Retry path.
- **Share links** (#16): `ShareControl` copies `shareUrlFor(page, config)`, which is the
  page URL plus `?config=<id>` (the plain URL for the default).
  - It's enabled for standard and published configs, and disabled for private ones
    ("Publish it first").
  - If the clipboard fails, it shows the link to copy by hand. `features/configurations/url.ts` `useConfigParam()` syncs it with the
  URL: picking pushes a history entry, Back/Forward work, and reload keeps it. Picking the
  default **removes** the param, so the base URL means "default".
- **Picker** (`features/configurations/ConfigurationPicker.tsx`): a native `<select>` with
  optgroups, fed by **one** `scope=all` request that `groupConfigurations()` splits into
  Standard (system), My configurations (own, private or published) and Shared (others'
  published). `useConfiguration(id)` fetches the body, with `keepPreviousData` so the
  map doesn't flash while switching.
- **Identity in the web** (stub, D4): the "Viewing as" switcher (`identity/UserSwitcher.tsx`,
  badged "demo, not secure") lists `GET /api/users` and calls `setCurrentUserId()`.
  - Components read the user only through `identity/useCurrentUser.ts`: localStorage
    `configurable-map:userId`, synced across tabs.
  - Query keys include the user id, because visibility depends on the caller.
  - Switching to a user who can't see the active private config falls back to the
    default (`identity/switching.ts` `isVisibleTo`), instead of showing them a 404.
  - A stored id the API doesn't know (e.g. after a DB reset) is cleared, because the API
    401s unknown ids.
- **Editor** (`features/editor/`, #11):
  - "Edit" opens a side panel on a **draft** (`useDraft`) of the active config. The saved
    config is untouched until "Save as…" (#13).
  - **Live preview:** the map shows the draft, debounced by 150 ms and **applied only
    while valid**, so an invalid draft keeps the last valid version on the map.
  - Errors appear inline by path from `validateConfiguration(draft, fields)`. The fields
    come from `layer.fields`, converted to REST type names (`map/fields.ts`), so the
    browser and the API agree on what's numeric.
  - Picking a ramp field fits the first and last stops to the field's min and max (an
    ArcGIS statistics query).
  - Discarding a dirty draft (picking another config, closing the editor, leaving the
    page) asks for confirmation.
  - Ramp maths lives in pure helpers (`ramps.ts`). `RampEditor` takes functional
    updates, so a slow range lookup can't overwrite newer edits.
  - **Save as…** (`SaveDialog`, #13) creates a **new private** configuration. There's
    no overwrite, because configurations are immutable.
    - It uses `useCreateConfiguration()`, which seeds the detail cache and invalidates
      every list.
    - On success the new config becomes active (`?config=`), and the draft resets to it.
    - API errors are mapped by `saveErrors.ts`: `body.name` and 409 → under Name,
      `body.description` → under Description, `body.body.*`, 401 and network errors →
      general.
    - It's a native `<dialog>` with `showModal()`: modal, focus-trapped, and closes on
      Escape. In scripted browser tests, open it with a real click: Chrome ignores Escape
      on a dialog opened without user activation.
  - **Table section** (`TableEditor`, #12) edits `tableConfig.columns` directly: the
    ordered list of visible fields.
    - Visible columns come first, in order, with ↑/↓ buttons. Hidden fields follow in
      layer order. Ticking appends to the end.
    - There's a filter box and "Show all". The helpers live in `columns.ts`.
    - Rows are keyed by field name, so keyboard focus stays on the ↑/↓ button that moved
      a row. Don't key them by index.
- The legend's `<arcgis-expand>` uses `mode="floating"`. In the default "auto" mode it
  becomes a full-screen drawer when the editor narrows the map.
- **Where configs get applied:** in `App.tsx`, a `useEffect` keyed on
  `[layer, table, previewBody, fields]` (the draft or the saved config, debounced and
  validated). The table element is held in **state**
  (`ref={setTable}`), not a ref, so a config that arrives after the table mounts still
  gets applied. The starter did this in the ref callback, which re-ran on every render.
- **Web errors:** every failed request becomes an `ApiError` (`status`, `title`,
  `detail`, `errors[]`):
  - a problem+json body is parsed
  - 502/503/504 = "API unavailable", which is what the Vite proxy returns when the API is down
  - a fetch failure = status 0 "Network error"
  - Queries don't retry 4xx. If the default config fails to load, the map still works
    with the default symbol and all columns, and `StatusBar` offers Retry.
- ArcGIS SDK v5 web components (`<arcgis-map>`, `<arcgis-feature-table>`, etc.) are
  registered by side-effect imports in `App.tsx`. Their JSX types come from the
  `/// <reference types="@arcgis/map-components/types/react" />` line in `apps/web/src/main.tsx`.

## Backend rules (enforced in the service layer, not routes)

Layering in `apps/api/src`:
- `routes/` is HTTP only: Zod params, query, headers and responses, plus OpenAPI metadata.
- `services/` holds the rules. They throw `ProblemError`s.
- `repositories/` is Drizzle queries only, with no rules.
- DTO and response schemas live in `schemas/`.
- Everything is wired by hand in `app.ts`, which is the composition root.

- Visibility is `system` (everyone, no owner), `private` (owner only) or `published`
  (everyone). A non-owner asking for someone else's private config gets **404**, not 403.
  This is `canRead()` in `services/configuration-service.ts`.
- List `scope`:
  - `all` (default) = system + published + the caller's own
  - `system`
  - `published` = all published, including the caller's own
  - `mine` = needs identity, otherwise 401
  - Lists return `{ items: Summary[] }` without `body`, ordered: default, system, then newest.
- **Create** (`POST …/configurations`) needs an identity (401 otherwise). The server sets
  everything except `name`, `description` and `body`: always `private`, owned by the
  caller, never the default.
  - The request is a strict object, so `visibility`, `isDefault` or `ownerId` → **400**
    (no mass assignment).
  - A structurally bad config → **400**, from the route schema.
  - Valid shape but unknown or non-numeric fields → **422**, from the service checking
    against `datasets.fields`.
  - A duplicate name per owner+dataset → **409**. This is caught from the DB unique
    constraint (no check-then-insert race).
  - Error paths are request-relative in all cases (`body.name`,
    `body.body.symbolConfig.size.field`), so the web form can map both 400s and 422s
    onto fields.
- Exactly one default config per dataset (partial unique index), and it must be `system`.
- Configurations are immutable (update and delete aren't in scope), so publishing a
  config can't change what others already use. The **only** state change is
  **publish** (#15): `private → published`, one-way, and the body never changes.
- **Publish** (`POST /api/configurations/:id/publish`):
  - 401 anonymous; 404 when the caller can't see it; 403 when they can see it but
    don't own it (system, or others' published); 200 otherwise.
  - It's **idempotent**: `publishedAt` keeps its original value.
  - The `UPDATE … WHERE id AND owner_id = caller AND visibility = 'private'` is the
    guard, so concurrent publishes are race-free. When it matches nothing, the service
    re-reads the row to choose the status.
  - Web: `PublishControl` shows "private" + **Publish…** (with `confirm()`) only for the
    owner, and a "published" badge otherwise. `usePublishConfiguration` updates the
    cached detail and invalidates the lists.
- Identity is a **stub `X-User-Id` header** (`plugins/identity.ts`), resolved to
  `request.user` (`User | null`):
  - no header = anonymous
  - a malformed or unknown id = **401**, never a silent fallback to anonymous
  - It is not secure, so don't build features that assume it is. Only `request.user` is
    read elsewhere, so real auth replaces just this hook.
- Errors are RFC 7807 `application/problem+json`, handled centrally in
  `apps/api/src/plugins/error-handler.ts`:
  - **400** = the request fails its Zod route schema, with `errors: [{ path: "body.x[1]", message }]`
  - **`ProblemError`** = throw it from services for 403/404/409/422
  - **422** = well-formed but breaks domain rules (e.g. an unknown field)
  - anything else = a logged, generic 500 that never leaks details
- **After changing routes or their schemas, run `pnpm openapi:generate`** and commit
  `docs/openapi.json`. CI fails if it's stale, and Prettier ignores it.
- OpenAPI is generated from the Zod route schemas: give every route `tags`, `summary` and
  `response` schemas so `/docs` stays complete. Routes are Zod-typed
  (`FastifyPluginAsyncZod`).
- `buildApp()` (`apps/api/src/app.ts`) wires everything without listening.
  `src/server.ts` is only the entrypoint (env config via `loadConfig()`, listen, graceful
  shutdown). The pg pool is `app.db`. Drizzle is created on the same pool with `createDb(pool)` (`src/db/client.ts`).

## Repo notes

- `origin` = `alvinchow97/ura-configurable-map` (private). `upstream` = the starter
  `CornCobs/configurable-map`, fetch-only (its push URL is disabled). `gh` is pinned
  with `gh repo set-default`, because otherwise it prefers the `upstream` remote.
- Work tracking lives on GitHub: issues #1–#19 across milestones M1–M5 on the Projects
  board https://github.com/users/alvinchow97/projects/2 (Backlog → Todo → In Progress →
  In Review → Done). Use `gh issue view <n>` for acceptance criteria.
- `scripts/github-bootstrap.sh` created that setup from `docs/backlog.md` and is
  idempotent. Run it only when the user asks.
