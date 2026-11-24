# Architecture — Configurable Map: Saved Display Configurations

Status: **Implemented** (written as the design in #1, updated to match the build in #17).
Decisions are recorded in the [Decision log](#8-decision-log). Each was made or revised
in the GitHub issue or PR named next to it. Exported diagrams: [`diagrams/`](diagrams/).

---

## 1. Problem & scope

Users currently re-configure how the Landscape Trees point dataset is displayed every
time they open the app. We add **saved configurations**, managed by a backend API, that
control:

| Concern | Requirement | Covered by |
|---|---|---|
| Symbology | point size and/or colour | `symbolConfig.size`, `symbolConfig.color` (field + stops) |
| Attribute table | column order and/or show/hide | `tableConfig.columns` (array order = column order, membership = visible) |
| Predefined | 1 default config, loaded on first start | seeded `system` configuration flagged `is_default` |
| Custom | create + name + save + reopen | `POST` / `GET` configuration endpoints, owner-scoped |
| Sharing | publish so others can use it | `publish` action → `published` visibility + shareable deep link |

Out of scope (per brief): updating or deleting configurations, real authentication,
production hardening.

---

## 2. System context

```mermaid
flowchart TB
    user([User<br/>browser])

    subgraph client["Web app (apps/web)"]
        ui["Config UI (React 19 + Vite 8)<br/>picker · editor (live preview) · Save as · Publish · Copy link"]
        who["Viewing as (stub identity)<br/>localStorage"]
        q["Server-state cache<br/>TanStack Query"]
        apiClient["Typed API client<br/>ApiError ← problem+json"]
        apply["configure()<br/>config → renderer + table template"]
        map["ArcGIS map + feature table<br/>@arcgis/map-components"]
    end

    subgraph shared["Shared contract"]
        schema["packages/config-schema (Zod)<br/>Configuration v1 · validators · HTTP DTOs · Problem"]
    end

    subgraph server["Config API (apps/api)"]
        routes["Fastify 5 routes + OpenAPI 3.1<br/>/api/* · /docs · /health"]
        identity["Identity hook<br/>X-User-Id → request.user"]
        svc["Configuration service<br/>visibility · ownership · validation"]
        repo["Repositories<br/>Drizzle ORM"]
    end

    db[("PostgreSQL 16<br/>constraints enforce the rules")]
    esri[["ArcGIS Online<br/>Landscape_Trees FeatureServer"]]

    user --> ui
    who --> apiClient
    ui --> q --> apiClient
    apiClient -- "JSON + X-User-Id<br/>(Vite proxies /api in dev)" --> routes
    routes --> identity --> svc --> repo --> db
    ui --> apply --> map
    map -- "features and field metadata" --> esri
    schema -. "validate + types" .-> ui
    schema -. "types" .-> apiClient
    schema -. "validate + OpenAPI" .-> routes
```

**Key point:** the backend owns *configurations*; it never proxies the map data. The map
keeps talking directly to ArcGIS Online, exactly as in the starter app. This keeps the
API small and the map fast.

---

## 3. Repository layout (pnpm monorepo)

```
configurable-map/
├─ apps/
│  ├─ web/                       # the starter React app, moved here
│  │  └─ src/
│  │     ├─ api/                 # typed client + TanStack Query hooks
│  │     ├─ features/configurations/  # picker, publish, share, ?config= URL sync
│  │     ├─ features/editor/     # draft, symbology + table editors, Save as dialog
│  │     ├─ map/                 # configure() (from the starter), field helpers
│  │     ├─ identity/            # "Viewing as" switcher (stub)
│  │     └─ components/          # header/status bar
│  └─ api/
│     ├─ src/
│     │  ├─ routes/              # HTTP layer: Zod schemas + OpenAPI metadata only
│     │  ├─ services/            # business rules (visibility, ownership, validation)
│     │  ├─ repositories/        # DB access (Drizzle), no rules
│     │  ├─ db/                  # schema, migrate, seed (+ field snapshot JSON)
│     │  ├─ plugins/             # identity, error handler, OpenAPI, database
│     │  └─ scripts/db.ts        # migrate / seed / setup CLI
│     ├─ drizzle/                # generated SQL migrations (committed, CI-checked)
│     └─ test/                   # integration tests against real Postgres
├─ packages/
│  └─ config-schema/             # Zod contract: Configuration, validators, DTOs
├─ docs/                         # architecture, diagrams, openapi.json, screenshots, backlog, ai-usage-log
├─ docker-compose.yml            # full stack (Postgres, migrate job, API, web/nginx) or Postgres only
└─ .github/                      # CI, Dependabot, issue/PR templates
```

Why a shared schema package: the `Configuration` type is the **contract** between
frontend and backend. Defining it once in Zod gives us the TS type (`z.infer`), runtime
validation on the API, client-side form validation, and the OpenAPI schema, all from
one source.

---

## 4. Data model

```mermaid
erDiagram
    users ||--o{ configurations : owns
    datasets ||--o{ configurations : "configures"

    users {
        uuid id PK
        text display_name
        timestamptz created_at
    }
    datasets {
        text id PK "e.g. landscape-trees"
        text title
        text layer_url
        jsonb fields "snapshot: name, type, alias"
    }
    configurations {
        uuid id PK
        text dataset_id FK
        uuid owner_id FK "NULL for system configs"
        text name
        text description
        text visibility "system | private | published"
        boolean is_default
        int schema_version "currently 1"
        jsonb body "validated Configuration"
        timestamptz created_at
        timestamptz published_at
    }
```

Constraints:

- `UNIQUE (dataset_id) WHERE is_default` gives exactly one default per dataset.
- `UNIQUE NULLS NOT DISTINCT (owner_id, dataset_id, name)` means a user can't have two
  configs with the same name, and nor can the system (all owner-less).
- `CHECK ((visibility = 'published') = (published_at IS NOT NULL))` keeps the publish
  timestamp honest. Others: trimmed name 1–100 chars, description ≤ 500, body is an
  object, slug dataset ids, `ON DELETE RESTRICT` foreign keys.
- `CHECK (visibility = 'system') = (owner_id IS NULL)` means system configs have no owner and user configs always do.
- `CHECK (NOT is_default OR visibility = 'system')` means only system configs can be the default.

Design notes:

- **The config body is JSONB, not normalised columns.** It is a document that is always
  read and written as a whole and is versioned by `schema_version`. Normalising stops and
  columns into tables would add joins with no query benefit. The metadata we *do* filter
  on (owner, visibility, dataset) are real columns.
- **`datasets.fields` is a snapshot** of the feature service's field list. The API uses it
  for semantic validation: field names must exist, and size/colour fields must be numeric.
  Trade-off: it can go stale if the service schema changes. An extension is to refresh it
  from `<layer_url>?f=json` on startup or on a schedule.
- **Configurations are immutable** because update and delete aren't required. That makes
  publishing safe: a shared config can't change under the people using it. When editing
  is added later, use a `configuration_versions` table so published versions stay pinned.

### Configuration body (v1, unchanged from the starter)

```ts
type Configuration = {
  symbolConfig: {
    size?:  { field: string; stops: { value: number; size: number }[] };
    color?: { field: string; stops: { value: number; color: string }[] };
  };
  tableConfig: { columns: string[] };
};
```

We keep the provided schema as v1 so the provided `configure()` helper works unchanged.
Validation added on top:

- each ramp has at least 2 stops, with values strictly ascending
- colours are `#rrggbb`, sizes are between 1 and 64 px
- `columns` is non-empty, has no duplicates, and every column is a known field

Possible v2 changes (extension points): fixed symbol without a field, categorical
(unique-value) colour, explicit `{field, visible, label}` columns.

---

## 5. API design

Base path is `/api`. All requests and responses are JSON, and errors use
**RFC 7807 `application/problem+json`**. OpenAPI 3 is generated from the Zod schemas,
with Swagger UI at `/docs`.

| Method & path | Purpose | Notes |
|---|---|---|
| `GET /health` | Liveness + DB check | |
| `GET /api/me` | Current (stub) user | `{ user: User \| null }` from `X-User-Id`. An unknown id → 401 |
| `GET /api/users` | Demo users for the switcher | `{ items: User[] }`. Stub-only: remove it with real auth |
| `GET /api/datasets/:datasetId/configurations/default` | The default config | called on first load |
| `GET /api/datasets/:datasetId/configurations?scope=` | List configs visible to the caller | `scope`: `all` (default: system + published + own) \| `system` \| `mine` (401 without identity) \| `published` (all published). Returns `{ items: ConfigurationSummary[] }` without `body` |
| `GET /api/configurations/:id` | Full config | 404 if private and caller isn't the owner (we don't reveal that it exists). A malformed or unknown `X-User-Id` → 401 on any route |
| `POST /api/datasets/:datasetId/configurations` | Create a custom config | body `{ name, description?, body }` → `201` + `Location` header. Always `private`, owned by the caller. 400 malformed or extra keys, 401 no identity, 404 dataset, 409 duplicate name, 422 fields don't fit the dataset |
| `POST /api/configurations/:id/publish` | Publish own config | 200 (idempotent, `publishedAt` kept) · 401 no identity · 403 visible but not yours (system or others' published) · 404 missing or others' private. One-way: there's no unpublish |

Visibility rules, enforced in the **service layer** and not in routes:

| Visibility | Who can read | Who can publish |
|---|---|---|
| `system` | everyone | n/a |
| `private` | owner | owner |
| `published` | everyone | n/a (already published) |

Example: `GET /api/configurations/7b1e…`

```json
{
  "id": "7b1e…",
  "datasetId": "landscape-trees",
  "name": "Carbon storage hotspots",
  "description": "Size by C_Storage, colour by Height",
  "visibility": "published",
  "isDefault": false,
  "owner": { "id": "…", "displayName": "Alice" },
  "schemaVersion": 1,
  "body": { "symbolConfig": { … }, "tableConfig": { "columns": ["Cmn_Name", "C_Storage", "Height"] } },
  "createdAt": "2026-11-22T03:10:00Z",
  "publishedAt": "2026-11-22T03:12:00Z"
}
```

Error example (`422`). Paths are request-relative: the request body's `body` field,
then the path inside the configuration.

```json
{ "type": "about:blank", "title": "Invalid configuration", "status": 422,
  "detail": "The configuration doesn't match the dataset's fields.",
  "instance": "/api/datasets/landscape-trees/configurations",
  "errors": [{ "path": "body.body.symbolConfig.size.field", "message": "Field 'Cmn_Name' is not numeric" }] }
```

**400 vs 422:** a request that doesn't match the endpoint's shape (including extra keys
such as `visibility`, a bad colour, or unsorted stops) is a **400** from the route's Zod
schema. A well-formed configuration that doesn't fit *this dataset* (an unknown field, or
a non-numeric ramp field) is a **422** from the service.

---

## 6. Key flows

### 6.1 First load

```mermaid
sequenceDiagram
    participant B as Browser (web)
    participant A as Config API
    participant D as PostgreSQL
    participant E as ArcGIS Online
    B->>E: load FeatureLayer (features + fields)
    alt URL has ?config=<id>
        B->>A: GET /api/configurations/<id>
    else
        B->>A: GET /api/datasets/landscape-trees/configurations/default
    end
    A->>D: SELECT … visibility check
    D-->>A: row
    alt readable
        A-->>B: 200 Configuration
        B->>B: configure(layer, table, body)
    else missing / someone else's private / malformed id
        A-->>B: 404 / 400 problem+json
        B->>A: GET …/configurations/default
        A-->>B: 200 default
        B->>B: configure(default) + "link isn't available" notice
    end
```

### 6.2 Create → publish → share

```mermaid
sequenceDiagram
    actor Alice
    actor Bob
    participant W as Web
    participant A as API
    Alice->>W: edit symbology and columns, "Save as…" name
    W->>A: POST /api/datasets/landscape-trees/configurations (X-User-Id: alice)
    A-->>W: 201 {id, visibility: private}
    Alice->>W: "Publish"
    W->>A: POST /api/configurations/{id}/publish
    A-->>W: 200 {visibility: published}
    Alice->>Bob: share link  /?config={id}
    Bob->>W: open link (X-User-Id: bob)
    W->>A: GET /api/configurations/{id}
    A-->>W: 200 (published → readable)
    Note over Bob,W: also listed under "Shared" in Bob's picker
```

---

## 7. Frontend design

- **Server state:** TanStack Query handles caching, loading and error states, and retries
  only non-4xx failures. Query keys include the user (visibility depends on the caller),
  and lists are invalidated after save or publish. The *active configuration* and the
  editor *draft* are local UI state.
- **The URL is the share mechanism:** the selected config id goes in `?config=` (pushState),
  so links can be shared and bookmarked, reload keeps them, and Back/Forward work. The
  default is the plain URL. **Copy link** copies it, and it's disabled for private configs.
  A link the user can't open falls back to the default with a notice.
- **Applying a config:** `configure()` (from the starter, unchanged) runs in a `useEffect`
  keyed on the debounced, **validated** preview body, the layer and the table (held in
  state), not in the ref callback, which re-ran on every render.
- **Editor** (a draft of the active config, with Reset and a confirm before discarding):
  - colour and size ramps: on/off, numeric fields only (from `layer.fields`, mapped to REST
    types so the browser and the API agree), stops fitted to the field's real min and max
  - columns: one ordered checklist, ↑/↓ reordering with keyboard focus kept, filter,
    Show all
  - live preview: debounced by 150 ms and applied only while valid. Inline errors come
    from the same `validateConfiguration()` as the API.
  - **Save as…** always creates a new private config (configs are immutable). API errors
    (409/400/422) are mapped onto the dialog's fields.
- **Picker:** a native `<select>` grouped into *Standard*, *My configurations* and *Shared*
  (published by others), from one `scope=all` request.
- **Publish:** shown only to the owner of the active private config, with a confirm (it's
  one-way). A "published" badge otherwise.
- **Identity stub:** "Viewing as" Anonymous / Alice / Bob, badged *demo, not secure*.
  Stored in `localStorage` and sent as `X-User-Id`. Stale ids are cleared.

---

## 8. Decision log

| # | Decision | Alternatives considered | Rationale / trade-off |
|---|---|---|---|
| D1 | Node + TypeScript (Fastify) backend in a pnpm monorepo | Spring Boot, FastAPI | One language, and the shared Zod schema is a single source of truth. Fastify has first-class schema and OpenAPI support. Trade-off: less "enterprise" than Spring. |
| D2 | PostgreSQL via Docker Compose | SQLite, JSON file | Realistic relational model with JSONB, partial unique indexes and CHECK constraints. Trade-off: reviewers need Docker. |
| D3 | Drizzle ORM + SQL migrations | Prisma, raw `pg` | Type-safe, close to SQL, lightweight, and migrations are plain SQL files that are easy to review. |
| D4 | Stub identity via `X-User-Id` header | No users, JWT login | Sharing needs owners, and real auth isn't asked for. Isolated in one Fastify plugin so it can be swapped for OIDC/JWT without touching services. **Not secure; demo only.** |
| D5 | Sharing = publish (visibility flag) + deep link | Per-user ACLs, share tokens, copy-to-account | Simplest model that meets "other users can use them". Extension: unlisted share tokens, team/group ACLs, "duplicate to my configs". The full proposal, with rules, safety choices, alternatives and evolution, is in the [README](../README.md#sharing-mechanism-proposal) (#57). |
| D6 | Configurations immutable | Editable rows | Update and delete aren't required, and immutability makes publishing safe. Extension: versions table. Refined in #15: the body is immutable, and the only state change is a one-way `private → published` (no unpublish, so shared configs can't vanish from under others). |
| D7 | Keep the provided `Configuration` shape as v1 + `schema_version` | Redesign the schema | Respects the provided helper and makes future migration explicit. |
| D8 | Backend does not proxy ArcGIS data | API as a GIS proxy | Keeps the scope focused. Field metadata is snapshotted for validation. |
| D9 | RFC 7807 errors, OpenAPI from Zod | Ad-hoc errors, hand-written docs | Consistent errors, and docs that can't drift from the code. |
| D10 | Strict schema objects, with structural and semantic validation as separate layers (#4) | Permissive objects (unknown keys stripped); validating field names only in the UI | A typo like `colour` fails with a 422 instead of being silently dropped and stored. Structural rules work anywhere. Semantic rules need the dataset's field snapshot, so they take it as input, and the same rules run in both the API and the editor. Trade-off: adding a key means a new schema version, not a quiet addition. |
| D11 | The API runs on Node's native TypeScript type stripping: no build step and no tsx (#5) | `tsc` build to `dist/`; `tsx` at runtime | Fewer moving parts: `node --watch src/server.ts` in dev, the same command in prod, and the workspace schema package is imported as `.ts` source. Trade-offs: only erasable syntax is allowed (no enums or parameter properties, enforced by `erasableSyntaxOnly`), and it needs Node ≥ 22.18. Extension: add a bundling step if startup time or deployment targets need it. |
| D12 | The HTTP contract (DTOs, Problem) and validators live in the shared package. The web uses the DTOs **as types only** (responses aren't re-validated) but **runs the same `validateConfiguration()` as the API in the editor** (#9, revised in #11) | OpenAPI → TypeScript codegen; Zod-parse every response; separate client-side validation rules | One definition: the API validates and serializes against these schemas, and the web can't drift because a contract change breaks its typecheck. The editor shows exactly the errors the API would return (422 paths included). Cost: Zod plus the editor add about 28 KB gzipped to the main chunk (558 → 586 KB, about 0.6% of the roughly 4.6 MB of gzipped JS the ArcGIS app loads). Trade-off: responses aren't checked at runtime in the browser. |

---

## 9. Quality, testing, delivery

- **Tests (Vitest):**
  - `config-schema`: unit tests for the contract and validators
  - `api`: integration tests through Fastify `inject` against a **real Postgres**
    (Compose locally, a service container in CI). One test per DB constraint, plus the
    visibility rules, every status code, and OpenAPI.
  - `web`: unit tests plus React Testing Library component tests. ArcGIS is kept out of
    them by putting logic in pure helpers.
  - **Mutation checks:** the key rules were deliberately broken during development to
    confirm a test fails (recorded in `docs/ai-usage-log.md`).
- **CI (GitHub Actions)**, on every PR and on `main`:
  - **checks:** install (frozen lockfile), typecheck, lint, format, then the **migration
    drift** and **OpenAPI drift** checks (#58), then test and build
  - **Docker stack smoke test** (#55): builds the images, runs `docker compose up`, and
    exercises the app through nginx
  - Actions are pinned by SHA. Dependabot groups updates (policy from #34, in
    `.github/dependabot.yml`).
- **Workflow:**
  - every change starts as a GitHub Issue on the Project board
  - branches are named `<type>/<issue#>-slug`
  - PRs say `Closes #n`, and the PR template includes an AI-usage checklist
  - see [backlog.md](backlog.md)

## 10. Known limitations

See the README's *Known limitations* and *Further improvements* sections for the full,
current list. In short:
- Identity is spoofable (the header stub).
- There's no update, delete or unpublish, and no pagination on lists.
- The field snapshot can drift from the live service.
- There's a single dataset, though the model and routes are already dataset-scoped.
