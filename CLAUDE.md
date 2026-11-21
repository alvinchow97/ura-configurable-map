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

**Today:** only the upstream starter, a frontend-only Vite + React 19 + TypeScript app at
the repo root. There is no backend, linter or test runner yet.

**Target:** pnpm monorepo:
- `apps/web` (the starter, moved there)
- `apps/api` (Fastify + Zod + Drizzle on PostgreSQL via Docker Compose)
- `packages/config-schema` (the shared Zod `Configuration` schema, the single source of truth for TS types, API validation and OpenAPI)

Update the commands below as each part lands.

## Commands (current)

```bash
pnpm install
pnpm dev        # Vite dev server
pnpm build      # tsc -b && vite build. Also the only typecheck right now
pnpm preview
```

## Architecture: what needs several files to understand

- **Map data never goes through our backend.** `src/App.tsx` builds a `FeatureLayer`
  directly against Esri's public Landscape_Trees FeatureServer (1,148 points). Field
  names such as `Leaf_Area`, `Leaf_Bmass`, `Height` and `C_Storage` come from that
  service (`<FEATURE_LAYER_URL>?f=json`). The planned API stores only configurations.
- **`src/configuration.ts` is the contract.** `Configuration` = `symbolConfig`
  (optional `size` / `color`, each a numeric `field` + `stops`) + `tableConfig.columns`.
  `configure(layer, table, config)` applies it:
  - size and colour become ArcGIS visual variables on a `UniqueValueRenderer` with no
    unique values, which in practice acts like a simple renderer
  - columns become a `TableTemplate`, so **array order = column order** and **a field
    not in the list is hidden**
  - Keep this shape as schema **v1** (decision D7) so the provided helper keeps working.
    Extend it through `schemaVersion`, don't change it silently.
- **Where configs get applied:** the starter calls `configure` inside the
  `<arcgis-feature-table>` ref callback, which re-runs on every render. The planned
  approach is a `useEffect` keyed on the active config.
- ArcGIS SDK v5 web components (`<arcgis-map>`, `<arcgis-feature-table>`, etc.) are
  registered by side-effect imports in `App.tsx`. Their JSX types come from the
  `/// <reference types="@arcgis/map-components/types/react" />` line in `src/main.tsx`.

## Planned backend rules (enforce in the service layer, not routes)

- Visibility is `system` (everyone, no owner), `private` (owner only) or `published`
  (everyone). A non-owner asking for someone else's private config gets **404**, not 403.
- Exactly one default config per dataset (partial unique index), and it must be `system`.
- Configurations are immutable (update and delete aren't in scope), so publishing a
  config can't change what others already use.
- Identity is a **stub `X-User-Id` header**, isolated in one Fastify plugin so it can be
  replaced with real auth. It is not secure; don't build features that assume it is.
- Errors are RFC 7807 `application/problem+json`. OpenAPI is generated from the Zod
  schemas and served at `/docs`.

## Repo notes

- `origin` = `alvinchow97/ura-configurable-map` (private). `upstream` = the starter
  `CornCobs/configurable-map`, fetch-only (its push URL is disabled). `gh` is pinned
  with `gh repo set-default`, because otherwise it prefers the `upstream` remote.
- Work tracking lives on GitHub: issues #1–#19 across milestones M1–M5 on the Projects
  board https://github.com/users/alvinchow97/projects/2 (Backlog → Todo → In Progress →
  In Review → Done). Use `gh issue view <n>` for acceptance criteria.
- `scripts/github-bootstrap.sh` created that setup from `docs/backlog.md` and is
  idempotent. Run it only when the user asks.
