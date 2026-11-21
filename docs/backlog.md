# Backlog & GitHub workflow

This is the planned work, organised for **GitHub Issues + Milestones + a Projects (v2) board**.
[`scripts/github-bootstrap.sh`](../scripts/github-bootstrap.sh) creates all of it once the repo
is on GitHub. After that, GitHub Issues are the source of truth and this file is only the
initial plan.

## Project board

Board **"Configurable Map — Saved Configurations"**. Status columns:
`Backlog → Todo → In Progress → In Review → Done`.

Suggested custom fields: **Area** (api / web / schema / infra / docs) and **Size** (S / M / L).

## Labels

| Label | Use |
|---|---|
| `type:feature` `type:chore` `type:docs` `type:bug` | What kind of change |
| `area:api` `area:web` `area:schema` `area:infra` `area:docs` | Where it lands |
| `priority:p1` `priority:p2` | p1 = needed to meet the brief, p2 = nice to have |

## Conventions

- **Branches:** `<type>/<issue#>-<slug>`, e.g. `feat/7-default-config-endpoint`
- **Commits:** Conventional Commits, e.g. `feat(api): add publish endpoint (#15)`
- **PRs:** one issue per PR, the body says `Closes #<n>`, and every PR fills in the template, including the AI-usage checklist
- **Definition of done:** acceptance criteria met, tests pass in CI, docs and API docs updated, [AI usage log](ai-usage-log.md) entry added if AI was used

## Milestones & issues

### M1 — Foundations
| # | Title | Labels |
|---|---|---|
| 1 | Restructure into pnpm monorepo (`apps/web`, `apps/api`, `packages/config-schema`) | chore, infra, p1 |
| 2 | Docker Compose for PostgreSQL + `.env.example` | chore, infra, p1 |
| 3 | GitHub Actions CI: typecheck, lint, test (with Postgres service), build | chore, infra, p1 |

### M2 — Configuration API
| # | Title | Labels |
|---|---|---|
| 4 | Shared Zod `Configuration` v1 schema + semantic validators | feature, schema, p1 |
| 5 | API scaffold: Fastify, OpenAPI/Swagger UI, `/health`, problem+json errors | feature, api, p1 |
| 6 | DB schema, migrations and seed (users, dataset field snapshot, default config) | feature, api, p1 |
| 7 | Read endpoints: default, by id, list with `scope` + visibility rules | feature, api, p1 |
| 8 | `POST` create custom configuration (validated, private, owner-scoped) | feature, api, p1 |

### M3 — Frontend configuration UX
| # | Title | Labels |
|---|---|---|
| 9 | Typed API client + TanStack Query; load default config on startup | feature, web, p1 |
| 10 | Configuration picker (Standard / Mine / Shared) | feature, web, p1 |
| 11 | Symbology editor: size and colour field + stops, live preview | feature, web, p1 |
| 12 | Attribute table editor: show/hide + reorder columns | feature, web, p1 |
| 13 | "Save as…" dialog with name/description and validation errors | feature, web, p1 |

### M4 — Identity & sharing
| # | Title | Labels |
|---|---|---|
| 14 | Stub identity: user switcher + `X-User-Id` plugin | feature, api+web, p1 |
| 15 | Publish endpoint + Publish button | feature, api+web, p1 |
| 16 | Share link: `?config=<id>` deep link + copy button | feature, web, p1 |

### M5 — Documentation & submission
| # | Title | Labels |
|---|---|---|
| 17 | Export the architecture diagram + complete README (all sections in the brief) | docs, p1 |
| 18 | Write the README AI usage disclosure from `docs/ai-usage-log.md` | docs, p1 |
| 19 | Final review: clean-clone setup test, link check, submit repo URL | chore, p1 |

The issue numbers above assume they're created in this order on an empty repo.
