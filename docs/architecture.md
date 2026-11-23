# Architecture — Configurable Map: Saved Display Configurations

Status: **Proposed** (design before implementation). Decisions are recorded in the
[Decision log](#8-decision-log); changes to them should go through a GitHub issue.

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
flowchart LR
    user([User<br/>browser])

    subgraph client["Web app — apps/web (React 19 + Vite)"]
        ui["Config UI<br/>picker · editor · save · publish · share"]
        q["Server-state cache<br/>TanStack Query"]
        apiClient["Typed API client"]
        apply["configure()<br/>config → renderer + table template"]
        map["ArcGIS map + feature table<br/>@arcgis/map-components"]
    end

    subgraph shared["packages/config-schema"]
        schema["Zod schema<br/>Configuration v1 + validators"]
    end

    subgraph server["Config API — apps/api (Fastify + TS)"]
        routes["Routes + OpenAPI<br/>/api/* · /docs"]
        identity["Identity stub<br/>X-User-Id header"]
        svc["Configuration service<br/>visibility & ownership rules"]
        repo["Repository<br/>Drizzle ORM"]
    end

    db[("PostgreSQL 16<br/>Docker")]
    esri[["ArcGIS Online<br/>Landscape_Trees FeatureServer"]]

    user --> ui
    ui --> q --> apiClient
    apiClient -- "HTTPS JSON + X-User-Id" --> routes
    routes --> identity --> svc --> repo --> db
    ui --> apply --> map
    map -- "features & field metadata" --> esri
    schema -. "imported by" .-> apiClient
    schema -. "imported by" .-> routes
```

**Key point:** the backend owns *configurations*; it never proxies the map data. The map
keeps talking directly to ArcGIS Online, exactly as in the starter app. This keeps the
API small and the map fast.

---

## 3. Repository layout (pnpm monorepo)

```
configurable-map/
├─ apps/
│  ├─ web/                 # the starter React app, moved here
│  │  └─ src/
│  │     ├─ api/           # typed client + TanStack Query hooks
│  │     ├─ features/config/  # picker, editors, save/publish dialogs
│  │     ├─ map/           # layer setup + configure() (from starter)
│  │     └─ identity/      # current-user switcher (stub)
│  └─ api/
│     ├─ src/
│     │  ├─ routes/        # HTTP layer: request/response schemas only
│     │  ├─ services/      # business rules (visibility, ownership, default)
│     │  ├─ repositories/  # DB access (Drizzle)
│     │  ├─ db/            # schema, migrations, seed
│     │  └─ plugins/       # identity, error handler, swagger
│     └─ test/
├─ packages/
│  └─ config-schema/       # Zod Configuration schema, TS types, validators
├─ docs/                   # architecture, backlog, ai-usage-log
├─ docker-compose.yml      # postgres (+ optional api/web)
└─ .github/                # issue/PR templates, CI workflow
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
- `UNIQUE (owner_id, dataset_id, name)` means a user can't have two configs with the same name.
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

Error example (`422`):

```json
{ "type": "about:blank", "title": "Invalid configuration", "status": 422,
  "errors": [{ "path": "body.symbolConfig.size.field", "message": "Field 'Cmn_Name' is not numeric" }] }
```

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
    A-->>B: 200 Configuration
    B->>B: configure(layer, table, body)
```

### 6.2 Create → publish → share

```mermaid
sequenceDiagram
    actor Alice
    actor Bob
    participant W as Web
    participant A as API
    Alice->>W: edit symbology & columns, "Save as…" name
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

- **Server state:** TanStack Query handles caching, loading and error states, and
  invalidates the list after save or publish. The *active configuration* is local UI state.
- **The URL is the share mechanism:** the selected config id goes in `?config=`, so
  links can be shared and bookmarked and the back button works.
- **Applying a config:** `configure()` (from the starter) runs in a `useEffect` keyed
  on `[layer, table, activeConfig]`, not in the ref callback, which re-runs on every render.
- **Editor:**
  - field pickers come from `layer.fields`, numeric only for size and colour
  - stops are edited in a small table
  - columns are a checklist with up/down reordering
  - changes preview live on the map before saving
- **Picker:** grouped into *Standard* (system), *My configurations* and *Shared*
  (published by others).
- **Identity stub:** a user switcher in the header. Its value is sent as `X-User-Id`
  and kept in `localStorage`.

---

## 8. Decision log

| # | Decision | Alternatives considered | Rationale / trade-off |
|---|---|---|---|
| D1 | Node + TypeScript (Fastify) backend in a pnpm monorepo | Spring Boot, FastAPI | One language, and the shared Zod schema is a single source of truth. Fastify has first-class schema and OpenAPI support. Trade-off: less "enterprise" than Spring. |
| D2 | PostgreSQL via Docker Compose | SQLite, JSON file | Realistic relational model with JSONB, partial unique indexes and CHECK constraints. Trade-off: reviewers need Docker. |
| D3 | Drizzle ORM + SQL migrations | Prisma, raw `pg` | Type-safe, close to SQL, lightweight, and migrations are plain SQL files that are easy to review. |
| D4 | Stub identity via `X-User-Id` header | No users, JWT login | Sharing needs owners, and real auth isn't asked for. Isolated in one Fastify plugin so it can be swapped for OIDC/JWT without touching services. **Not secure; demo only.** |
| D5 | Sharing = publish (visibility flag) + deep link | Per-user ACLs, share tokens, copy-to-account | Simplest model that meets "other users can use them". Extension: unlisted share tokens, team/group ACLs, "duplicate to my configs". |
| D6 | Configurations immutable | Editable rows | Update and delete aren't required, and immutability makes publishing safe. Extension: versions table. Refined in #15: the body is immutable, and the only state change is a one-way `private → published` (no unpublish, so shared configs can't vanish from under others). |
| D7 | Keep the provided `Configuration` shape as v1 + `schema_version` | Redesign the schema | Respects the provided helper and makes future migration explicit. |
| D8 | Backend does not proxy ArcGIS data | API as a GIS proxy | Keeps the scope focused. Field metadata is snapshotted for validation. |
| D9 | RFC 7807 errors, OpenAPI from Zod | Ad-hoc errors, hand-written docs | Consistent errors, and docs that can't drift from the code. |
| D10 | Strict schema objects, with structural and semantic validation as separate layers (#4) | Permissive objects (unknown keys stripped); validating field names only in the UI | A typo like `colour` fails with a 422 instead of being silently dropped and stored. Structural rules work anywhere. Semantic rules need the dataset's field snapshot, so they take it as input, and the same rules run in both the API and the editor. Trade-off: adding a key means a new schema version, not a quiet addition. |
| D11 | The API runs on Node's native TypeScript type stripping: no build step and no tsx (#5) | `tsc` build to `dist/`; `tsx` at runtime | Fewer moving parts: `node --watch src/server.ts` in dev, the same command in prod, and the workspace schema package is imported as `.ts` source. Trade-offs: only erasable syntax is allowed (no enums or parameter properties, enforced by `erasableSyntaxOnly`), and it needs Node ≥ 22.18. Extension: add a bundling step if startup time or deployment targets need it. |
| D12 | The HTTP contract (DTOs, Problem) and validators live in the shared package. The web uses the DTOs **as types only** (responses aren't re-validated) but **runs the same `validateConfiguration()` as the API in the editor** (#9, revised in #11) | OpenAPI → TypeScript codegen; Zod-parse every response; separate client-side validation rules | One definition: the API validates and serializes against these schemas, and the web can't drift because a contract change breaks its typecheck. The editor shows exactly the errors the API would return (422 paths included). Cost: Zod plus the editor add about 28 KB gzipped to the main chunk (558 → 586 KB, about 0.6% of the roughly 4.6 MB of gzipped JS the ArcGIS app loads). Trade-off: responses aren't checked at runtime in the browser. |

---

## 9. Quality, testing, delivery

- **Tests:**
  - Vitest unit tests for the schema validators and the service rules
  - API integration tests using Fastify `inject` against a real Postgres (Compose / CI service container)
  - light component tests for the editors
- **CI (GitHub Actions):** install, then typecheck, lint, test, build, on every PR.
- **Workflow:**
  - every change starts as a GitHub Issue on the Project board
  - branches are named `<type>/<issue#>-slug`
  - PRs say `Closes #n`, and the PR template includes an AI-usage checklist
  - see [backlog.md](backlog.md)

## 10. Known limitations (initial)

- Identity is spoofable (header stub).
- No update, delete or unpublish, and no pagination on lists (the dataset and user counts are tiny).
- The field snapshot can drift from the live service.
- There's a single dataset, though the model and routes are already dataset-scoped for more.
