# Configurable Trees: saved display configurations

A full-stack extension of the [Configurable Map starter](https://github.com/CornCobs/configurable-map):
users **save, reuse and share configurations** that control how the Landscape Trees
dataset is shown on the map (point colour and size) and in the attribute table (which
columns, in which order), instead of reconfiguring the display every time.

## Reviewer quick start

Only **Docker** is needed:

```bash
docker compose up --build
```

Then open **http://localhost:8080** and follow the
[two-minute walkthrough](#using-the-app): switch *Viewing as* to Alice, **Edit**,
**Save as…**, **Publish…**, then switch to Bob. API docs: **http://localhost:8080/docs**.
For a development setup with Node and pnpm, see [Local setup](#local-setup).

| | |
|---|---|
| ![The default "Standard view": trees coloured by leaf area and sized by leaf biomass, with a 7-column attribute table](docs/screenshots/1-default-view.jpg) **1. Default.** "Standard view" loads on start, from the API. | ![The editor panel: the colour field changed to Height with stops 1–132, previewed live on the map and legend](docs/screenshots/2-editor-live-preview.jpg) **2. Edit.** Colour by `Height`: the stops fit the field's range and the map previews it live. |
| ![The "Save as new configuration" dialog with the name "Tall trees" and a description](docs/screenshots/3-save-as-dialog.jpg) **3. Save as…** A named, private configuration owned by Alice. | ![Viewing as Bob: "Tall trees by Alice" selected from the Shared group, with a "published" badge, applied to the map](docs/screenshots/4-shared-with-bob.jpg) **4. Shared.** After Alice publishes, Bob finds it under *Shared* and can open its link. |

**Contents**
[Quick start](#reviewer-quick-start) ·
[Overview](#solution-overview) ·
[Architecture](#architecture) ·
[Local setup](#local-setup) ·
[Using the app](#using-the-app) ·
[Sharing](#sharing-mechanism-proposal) ·
[API](#api-documentation) ·
[Changes to the starter](#changes-to-the-starter-app) ·
[Assumptions and trade-offs](#assumptions-and-trade-offs) ·
[Known limitations](#known-limitations) ·
[Further improvements](#further-improvements) ·
[Testing and CI](#testing-and-ci) ·
[How this was built](#how-this-was-built) ·
[AI usage](#ai-usage-disclosure)

---

## Solution overview

| Requirement (brief) | How it's met |
|---|---|
| **Symbology settings**: point size and/or colour | A colour ramp and/or a size ramp, each driven by a numeric field with 2–10 stops. They're edited in the app with a live map preview. |
| **Attribute display settings**: order and/or show/hide | `tableConfig.columns` is the ordered list of visible fields. The editor shows/hides fields and reorders them with ↑/↓ (keyboard-accessible), with a live table preview. |
| **Predefined configuration**: one default, loaded on first start | A seeded **"Standard view"** system configuration. The app loads it on start (and whenever the URL names no configuration). The database guarantees exactly one default per dataset. |
| **Custom configurations**: create, name, save via the API, reopen later | **Edit → Save as…** stores a named, private configuration through `POST /api/…/configurations`. It's listed under **My configurations** in the picker, and its URL (`?config=<id>`) reopens it. |
| **Sharing**: publish so others can use it | The owner clicks **Publish…** (one-way), and the configuration then appears under **Shared** for everyone. **Copy link** gives a URL that opens it directly. |

Behind the UI, a **Fastify + PostgreSQL API** stores configurations. It validates them
against the dataset's real fields, enforces ownership and visibility, and documents
itself with OpenAPI. A **shared Zod contract** keeps the web app, the API and the docs in
step.

## Architecture

![System architecture](docs/diagrams/system-architecture.svg)

- **Web app (`apps/web`)**: the starter's React app, extended.
  - It still loads the map data **directly from ArcGIS Online**; the API never proxies GIS data.
  - It talks to the API through a typed client and TanStack Query, and applies a
    configuration with the starter's own `configure()` helper, unchanged.
- **Config API (`apps/api`)**: Fastify 5 on Node's native TypeScript support, layered as
  **routes** (HTTP and schemas) → **services** (rules) → **repositories** (Drizzle).
  - Errors are always RFC 7807 `application/problem+json`.
  - The OpenAPI 3.1 spec is generated from the same Zod schemas that validate requests.
- **Shared contract (`packages/config-schema`)**: one Zod definition of the
  `Configuration`, its validators, and the HTTP request/response shapes.
  - The API uses it to validate and to generate OpenAPI.
  - The web uses it for types and to show the editor the **same validation errors the
    API would return**.
- **PostgreSQL 16**: the business rules are **database constraints**, not just code:
  - exactly one default per dataset
  - system configs have no owner, and only they can be the default
  - names are unique per owner
  - `published_at` is set exactly when a config is published

| More detail | |
|---|---|
| Full design, data model, API rules, flows | [`docs/architecture.md`](docs/architecture.md) |
| **Decision log** (D1–D12, with alternatives and trade-offs) | [`docs/architecture.md#8-decision-log`](docs/architecture.md#8-decision-log) |
| Exported diagrams | [system](docs/diagrams/system-architecture.svg) · [data model](docs/diagrams/data-model.svg) · [first load](docs/diagrams/flow-first-load.svg) · [create → publish → share](docs/diagrams/flow-create-publish-share.svg) |

### Repository layout

```
apps/web/                  React 19 + Vite 8 + ArcGIS Maps SDK (the starter, extended)
apps/api/                  Fastify 5 + Drizzle + PostgreSQL (migrations in apps/api/drizzle)
packages/config-schema/    Zod contract shared by both
docs/                      architecture, diagrams, OpenAPI spec, screenshots, backlog, AI usage log
docker-compose.yml         full stack (docker compose up) or just PostgreSQL (pnpm db:up)
.github/                   CI, Dependabot, issue/PR templates
```

## Local setup

### Quick start: only Docker needed

```bash
docker compose up --build
```

Then open **http://localhost:8080** (API docs at **http://localhost:8080/docs**).

This builds and starts everything:
- PostgreSQL
- a one-shot `migrate` job (migrations and seed)
- the API
- the production web build, served by nginx, which proxies `/api` and `/docs` to the API

The first build takes about a minute, then later starts take seconds. Stop with
**Ctrl+C**; `docker compose down -v` also deletes the data. You need Docker running, with
`docker compose` (v2) on your `PATH`, and port 8080 free (or set `WEB_PORT`).

### Development setup (Node + pnpm)

**Prerequisites:**
- Node **≥ 22.18** (`.nvmrc` pins 26)
- **pnpm 12** (`npm i -g pnpm@12`; Node 25+ no longer bundles corepack)
- **Docker, running**, with the `docker` command and **Compose v2** (`docker compose`) on
  your `PATH`. With Docker Desktop on macOS, if `docker` isn't found, enable the CLI tools
  under *Settings → Advanced*.
- Free ports **5173** (web), **3000** (API) and **5432** (PostgreSQL). To change them, see
  `.env.example`.

```bash
pnpm install          # installs all workspaces
pnpm db:up            # starts PostgreSQL 16 in Docker and waits until it's healthy
pnpm db:setup         # applies migrations and seeds demo users, the dataset and the default config
pnpm dev              # web on http://localhost:5173 and API on http://localhost:3000
```

Then open **http://localhost:5173**. API docs: **http://localhost:3000/docs**.

- **No `.env` is needed.** Every setting has a default matching `docker-compose.yml`, so
  the API's startup notice `../../.env not found. Continuing without it.` is expected. To
  change ports or credentials, copy `.env.example` to `.env`.
- On the **first** `pnpm dev` after installing, Vite pre-bundles the ArcGIS SDK, so the
  map and table can stay blank for **20–40 seconds**. Later loads are fast.
- In development, Vite proxies `/api` to the API, so there's no CORS to configure.

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm dev:web` / `pnpm dev:api` | Run both / the web only / the API only (watch mode) |
| `pnpm test` | All tests. The API tests use the `configmap_test` database, so run `pnpm db:up` first. |
| `pnpm check` | Typecheck + lint + format check (CI also runs tests, build and the drift checks) |
| `pnpm build` | Production build of the web app |
| `pnpm db:reset` | Wipe the database volume and start fresh (then `pnpm db:setup`) |
| `pnpm db:psql` | A psql shell into the dev database |

## Using the app

A two-minute walkthrough of every requirement:

1. **Default:** on first load the header shows **Standard view (default)**: colour by
   leaf area, size by leaf biomass, and 7 table columns.
2. **Pick a user:** set **Viewing as** to **Alice**. This is a demo identity, not a
   login; see *Assumptions*.
3. **Edit:** click **Edit**.
   - Change the colour field (for example to `Height`). The stops fit the field's range,
     and the map updates live.
   - Turn size off, or edit the stops.
   - Under *Attribute table*, untick or reorder columns. The table updates live.
   - An invalid value shows an inline error, and the map keeps the last valid version.
4. **Save:** click **Save as…**, give it a name, and save. It becomes the active
   configuration, appears under **My configurations**, and the URL gains `?config=<id>`.
   Reload to reopen it.
5. **Share:** click **Publish…** and confirm, then **Copy link**. If the browser blocks
   clipboard access, the link appears in a small box to copy by hand.
6. **As someone else:** switch **Viewing as** to **Bob**. Alice's configuration is under
   **Shared, "by Alice"**. Opening the copied link as Bob loads it. A link to someone
   else's *private* configuration shows a notice and the standard view instead.

## Sharing mechanism (proposal)

The brief leaves the sharing mechanism open. **The proposal: publish + link.**

A configuration starts **private** (only its owner sees it). The owner can **publish** it,
and it then appears under **Shared** for every user and can be opened by anyone through
its link (`?config=<id>`).

**How it works for users**
1. **Save as…** creates a private configuration owned by you.
2. **Publish…** (with a confirmation) makes it visible to everyone, listed as "… by Alice"
   under *Shared*.
3. **Copy link** gives a URL that opens it directly, for example in a chat or an email.

![Create, publish and share: Alice saves and publishes; Bob opens the link](docs/diagrams/flow-create-publish-share.svg)

**The rules** (enforced by the API, and partly by the database itself)

| Configuration | Who sees it in their list | Who can open its link | Who can publish it |
|---|---|---|---|
| **Standard** (e.g. "Standard view") | everyone | everyone | nobody (already shared) |
| **Private** | its owner | its owner | its owner |
| **Published** | everyone (under *Shared*) | everyone | n/a (already published) |

**Why this design**
- **It fully meets "others can use them"** with the smallest model: one `visibility`
  value plus a link. There are no share lists to manage and no extra tables.
- **What you share stays stable.** Configurations are immutable (editing means *Save as*
  a new one), so a shared configuration never changes under the people using it.
  Publishing is one-way, so it doesn't disappear from under them either.
- **Links work everywhere.** The selection lives in the URL, so a shared link, a bookmark
  and the browser's Back button all behave the same way.

**Safety choices**
- **Only the owner can publish.** Anyone else gets a 403, or a 404 if they can't see it.
- **Someone else's private configuration is a 404, never a 403,** so ids can't be probed
  to learn that a private configuration exists. In the app, such a link shows a neutral
  "isn't available" notice and the standard view.
- **Publishing is decided by the database:** a single guarded update (owner +
  still-private), so two simultaneous requests can't conflict.
- **Copy link is disabled for private configurations,** since nobody else could open them.

**Alternatives considered**

| Option | Pros | Cons | Decision |
|---|---|---|---|
| **Share with specific users** (a share list per configuration) | precise control | a user directory and share-management UI to build; more rules to test | later, if needed |
| **Unlisted links** (only people with the link can open it, and it's not listed under *Shared*) | private-ish sharing without a public listing | links can be forwarded; needs a third visibility state | **the first extension** (see below) |
| **Team / group sharing** | fits organisations | needs real authentication and group membership | later, with real auth |
| **"Duplicate into my configurations"** | lets others build on a shared config | a convenience rather than sharing itself | **already possible** (open it → **Edit** → **Save as…**). A one-click shortcut is a cheap follow-up. |

**How it would evolve**
1. **Unlisted links:** add an `unlisted` visibility. The database change is a single
   constraint update, since it's a text column with a `CHECK` constraint, not a Postgres
   enum. The existing rules already fit: `canRead()` lets anyone open a configuration that
   isn't private, and lists only include standard and published ones (plus your own). The
   remaining work is an endpoint and a button to share as unlisted.
2. **A one-click "Duplicate to mine":** a shortcut for what **Edit → Save as…** already
   does on any shared configuration.
3. **Groups or specific users,** once real authentication replaces the demo identity.
4. **Replacing or withdrawing a shared configuration** would need version history, so
   anyone using a published version keeps a stable copy.

## API documentation

**Interactive docs:** http://localhost:3000/docs, or http://localhost:8080/docs with Docker
(Swagger UI, OpenAPI 3.1 at `/docs/json`).

**Without running anything:** [`docs/openapi.json`](docs/openapi.json) is the full
OpenAPI 3.1 spec, committed. It's generated from the same route schemas that validate
requests (`pnpm openapi:generate`), and CI fails if it's out of date, so it can't drift
from the code. Any OpenAPI viewer can open it.

| Method & path | Purpose |
|---|---|
| `GET /health` | Liveness + database check (200 / 503) |
| `GET /api/datasets/:datasetId/configurations/default` | The dataset's default configuration |
| `GET /api/datasets/:datasetId/configurations?scope=` | List visible configs (summaries). `scope`: `all` (default: standard + published + own), `system`, `mine`, `published` |
| `GET /api/configurations/:id` | One configuration, with its `body` |
| `POST /api/datasets/:datasetId/configurations` | Create a **private** configuration `{ name, description?, body }` → `201` + `Location` |
| `POST /api/configurations/:id/publish` | Publish your configuration (one-way, idempotent) |
| `GET /api/users`, `GET /api/me` | Demo users for the switcher, and who the API thinks you are (stub identity) |

**Identity:** send `X-User-Id: <uuid>` to act as a demo user. Seeded users:
- Alice `11111111-1111-4111-8111-111111111111`
- Bob `22222222-2222-4222-8222-222222222222`

No header means anonymous. An unknown or malformed id is a **401**, never a silent
fallback to anonymous.

**Errors** are always `application/problem+json`:

| Status | When |
|---|---|
| 400 | The request doesn't match the endpoint's shape. This includes server-owned fields such as `visibility`, which are rejected rather than ignored. |
| 401 | No identity where one is needed |
| 403 | You can see it but don't own it (publish) |
| 404 | Missing, **or someone else's private config**, so existence isn't revealed |
| 409 | Duplicate name |
| 422 | Well-formed, but doesn't fit the dataset (an unknown field, or a non-numeric ramp field) |

Field errors carry request-relative paths, e.g.
`{ "path": "body.body.symbolConfig.size.field", "message": "Field 'Cmn_Name' is not numeric" }`.

```bash
# Example: create a configuration as Alice
curl -s -X POST http://localhost:3000/api/datasets/landscape-trees/configurations \
  -H 'content-type: application/json' -H 'x-user-id: 11111111-1111-4111-8111-111111111111' \
  -d '{"name":"Tall trees","body":{"symbolConfig":{"color":{"field":"Height","stops":[{"value":1,"color":"#ffffcc"},{"value":132,"color":"#006837"}]}},"tableConfig":{"columns":["Cmn_Name","Height"]}}}'
```

## Changes to the starter app

The brief allows restructuring. These are the significant changes:

- **Monorepo:** the starter moved, unchanged at first, to `apps/web` (with `git mv`, so
  its history is kept), alongside `apps/api` and `packages/config-schema` (pnpm workspaces).
- **The configuration type** (`Configuration`) moved from `src/configuration.ts` into
  the shared package as a Zod schema, **with the same shape** (schema v1). The
  starter's **`configure()` helper is unchanged** (now `apps/web/src/map/configure.ts`).
- **Applying a configuration:** the starter called `configure()` inside the
  feature table's `ref` callback, which re-ran on every render. It now runs in a
  `useEffect` keyed on the (debounced, validated) configuration, the layer and the table.
- **The hard-coded sample `CONFIG` is gone.** It became the basis of the seeded default:
  the same symbology, with a more useful 7-column table.
- **Dependencies:**
  - Vite 5 → 8 and `@vitejs/plugin-react` 4 → 6, upgraded together because each needs
    the other
  - TypeScript 5.9 → 6.0 (with `vite/client` types for CSS imports)
  - the ArcGIS packages are aligned at 5.1.27
- **New UI:** a header with the configuration picker, **Edit**, **Publish…**, **Copy
  link** and **Viewing as**; an editor side panel; and the Save dialog. The legend's
  `<arcgis-expand>` is pinned to `mode="floating"`, because the default "auto" mode turned
  into a full-screen drawer when the editor narrows the map.

## Assumptions and trade-offs

The full reasoning, with the alternatives considered, is in the
[decision log](docs/architecture.md#8-decision-log). The main points:

- **Identity is a stub (D4).** The brief doesn't ask for authentication, but sharing needs
  owners. The `X-User-Id` header is resolved in **one** Fastify hook, and the web reads the
  user through **one** module. It is **not secure** (anyone can pick any user), and the
  UI says so. Real auth (e.g. OIDC) replaces those two places only.
- **Sharing is "publish + link" (D5).** The full proposal, with its rules, safety choices,
  alternatives and evolution, is in [Sharing mechanism](#sharing-mechanism-proposal).
- **Configurations are immutable; publishing is one-way (D6).** Update and delete aren't
  required, so "editing" is **Save as** a new config. A published config can't change or
  disappear from under the people using it. The only state change is
  `private → published`.
- **The brief's schema is kept as v1 (D7)**, so the provided helper works unchanged. Its
  limits (below) are noted as v2 candidates, behind `schema_version`.
- **Validation in two layers (D10):**
  - *structural*: the shape, 2–10 ascending stops, `#rrggbb` colours, 1–64 px sizes,
    unique columns. Unknown keys are rejected, not silently dropped.
  - *semantic*: checked against a snapshot of the dataset's fields, which must exist,
    and ramp fields must be numeric.
  - The browser runs the same code (D12), at a measured cost of about 28 KB gzipped.
- **The rules live in the database too.** Constraints make invalid states impossible even
  for a buggy service or a manual SQL fix. Duplicate names are caught from the unique
  constraint (no check-then-insert race), and publish is a guarded `UPDATE`.
- **404, not 403, for someone else's private config,** so ids can't be probed. 403 is used
  only when you can already see the config.
- **PostgreSQL in Docker (D2)** rather than SQLite: a realistic relational model at the
  cost of needing Docker. **The API runs on Node's native type stripping (D11):** no build
  step, but only erasable TypeScript syntax and Node ≥ 22.18.
- **The map data stays on ArcGIS Online (D8).** The API stores configurations only. The
  dataset's field list is **snapshotted** into the seed so validation works offline.
- **Single dataset:** the routes and the schema are dataset-scoped, but only
  `landscape-trees` is seeded, and the web app has its id and layer URL as constants.

## Known limitations

- **No real authentication:** the identity header is trivially spoofable, which is
  acceptable only for this demo.
- **No update, delete, rename or unpublish:** out of scope by the brief. "Save as" makes a
  new copy instead.
- **Lists aren't paginated:** fine for a handful of configs per user, but not at scale.
- **The field snapshot can drift** if the ArcGIS service changes its schema. Validation
  would then accept or reject fields based on stale data.
- **Configuration v1 can't express:**
  - a fixed colour or size without a field
  - categorical (unique-value) colouring, e.g. by `Condition`
  - custom column labels
  - keeping a column's position while hiding it
- **Name uniqueness is case-sensitive** ("Trees" and "trees" can coexist).
- **The publish confirmation** uses the browser's native `confirm()` dialog, which is
  functional but plain.
- **The first dev-server load is slow** (20–40 s) while Vite pre-bundles the ArcGIS SDK.
- **No browser end-to-end test suite.** UI flows were verified manually in a browser for
  every PR (recorded in the PRs and the AI log). Logic is covered by unit and component
  tests.

## Further improvements

- **Real authentication:** OIDC/JWT in the identity hook, mapping the token's `sub` to
  users. Drop `GET /api/users`.
- **Richer sharing** (see [the proposal](#sharing-mechanism-proposal)): unlisted
  share-by-link (the existing rules already fit it), a one-click "duplicate to my
  configurations" (today it's Edit → Save as…), and group or team sharing.
- **Lifecycle:** rename, delete, and a `configuration_versions` table for editing without
  breaking published versions. Unpublish, for configs nobody has opened yet.
- **Schema v2:** fixed symbols, unique-value colour, `{ field, visible, label }` columns,
  migrated or dual-read via `schema_version`.
- **Data:**
  - refresh the field snapshot from `<layer_url>?f=json` on startup or on a schedule
  - fetch the layer URL from the API to support multiple datasets
  - keyset pagination on lists
- **Quality:**
  - Playwright end-to-end tests for the flows above
  - drag-and-drop column reordering on top of the existing `moveColumn()`
  - an accessible custom confirm dialog
  - code-splitting the ArcGIS bundle
- **Operations:**
  - run migrations as a deploy step or job (Compose already runs them as a one-shot
    `migrate` service before the API starts)
  - structured request logging and metrics

## Testing and CI

- **228 tests** (Vitest): 30 for the schema package, 81 for the API, 117 for the web app.
  - **API tests are integration tests against a real PostgreSQL** (through Fastify
    `inject`). There's one test per database constraint (asserting the exact constraint
    name), plus the visibility rules and every status code.
  - **Web tests** cover the logic as pure functions, plus React Testing Library component
    tests. ArcGIS isn't rendered in tests.
- **Mutation checks:** for each rule-heavy change, the rule was deliberately broken to
  confirm a test fails, then restored. Each case is recorded in the AI log.
- **CI (GitHub Actions) on every PR and on `main`, in two jobs:**
  - **checks:** install (frozen lockfile), typecheck, lint, format, then two drift checks
    (fail if `schema.ts` changed without a committed migration, or if
    [`docs/openapi.json`](docs/openapi.json) is out of date), then test (with a
    Postgres service container) and build
  - **Docker stack smoke test:** builds the images, runs `docker compose up`, and tests
    through nginx exactly as a reviewer would: the page, health, the default config,
    OpenAPI, creating and publishing as Alice, and a share link
  - Actions are pinned by commit SHA. Dependabot groups updates.

## How this was built

- **Every change went through a GitHub issue and a PR** reviewed and merged by me, tracked
  on a GitHub **Projects** board (Backlog → Todo → In Progress → In Review → Done) with
  milestones M1–M5. There were no direct commits to `main` after setup.
- **Each PR records:**
  - what changed and why
  - how it was verified, including browser checks
  - its AI-usage entry
- The workflow is written down for both humans and AI agents in [`AGENTS.md`](AGENTS.md),
  and the planned backlog is in [`docs/backlog.md`](docs/backlog.md).

## AI usage disclosure

**Tool:** [Claude Code](https://claude.com/claude-code) (Anthropic, model Claude Opus 5.5)
in the Claude desktop app. It was the only AI tool used. Every AI-assisted task is
recorded as it happened in **[`docs/ai-usage-log.md`](docs/ai-usage-log.md)** (28
entries): what was asked, what was kept, what I changed or rejected, and how it was
checked.

**What I used it for**
- **Understanding and design:** reading the brief and the starter, proposing the
  architecture and data model, and drafting the decision log. I made the key choices:
  stack, database, identity approach, and the sharing model.
- **Implementation:** each GitHub issue was implemented on its own branch and opened as a
  PR. **I reviewed and merged every PR myself.** That's 27 PRs, plus Dependabot's.
- **Tests and checks:** writing unit, integration and component tests, running
  "mutation checks" (breaking a rule on purpose to prove a test catches it), and driving
  a browser to check every UI change as Alice, Bob and anonymous.
- **Workflow and docs:** the GitHub issues and Projects board setup, CI and Dependabot
  config, the Docker setup, this README, the architecture doc, the diagrams and the
  screenshots.

**One suggestion I accepted: a shared Zod contract.** Claude proposed defining the
`Configuration` (and later the API's request and response shapes) **once**, in
`packages/config-schema`, instead of separate types in the web app and the API. I kept
it because a single definition gives:
- the API's request validation and its OpenAPI docs
- the web app's types
- the editor's inline errors, which are therefore the same errors the API would return

A contract change breaks the typecheck on both sides, rather than drifting silently. The
measured cost of running the validators in the browser, about 28 KB gzipped, was worth it
([D10, D12](docs/architecture.md#8-decision-log)).

**One suggestion I rejected and replaced: SQLite → PostgreSQL.** Claude recommended
SQLite for zero-setup storage. I chose **PostgreSQL in Docker** instead, accepting that
reviewers need Docker, so the business rules could be enforced by the database itself:
- a partial unique index for "exactly one default"
- `CHECK` constraints for ownership and publish state
- `UNIQUE NULLS NOT DISTINCT` names

That choice reshaped the data layer: duplicate names and publishing are decided by
constraints and guarded updates instead of check-then-write code, so they're race-free.
In the same spirit, I declined Claude's offer to merge its own PRs once CI passed, and
kept a human review step on every change.

**How I verified the result**
- **CI on every PR:**
  - typecheck, lint, format
  - migration and OpenAPI drift checks
  - **228 tests**, with the API tested against a **real PostgreSQL**, not mocks
  - a production build
  - a **Docker smoke test** of the full stack, as a reviewer would run it
- **A fresh-clone run** before submission: following the README word for word on a reset
  database, which found and fixed four small documentation gaps.
- **Mutation checks** on the rule-heavy changes (visibility, ownership, validation, error
  handling), each confirming that a deliberately broken rule fails a test.
- **Hands-on browser checks** for every UI change, written up in each PR's "How to verify"
  section, then my own review before merging.
- **This process caught real AI mistakes**, all recorded in the log:
  - a `git clean` that deleted an uncommitted migration (regenerated and checked
    constraint by constraint, AI-010)
  - a test that wasn't testing what it claimed (AI-012)
  - an exported diagram that was invalid XML and would have shown as a broken image
    (AI-021)
  - UI issues that only showed in a real browser (AI-013, AI-015, AI-017)
