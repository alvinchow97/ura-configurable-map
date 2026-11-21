#!/usr/bin/env bash
# Creates the labels, milestones, issues and Projects (v2) board from docs/backlog.md
# in the GitHub repo the current checkout points at.
#
# Prerequisites:
#   - gh CLI authenticated with project scope:  gh auth refresh -s project
#   - gh default repo set to YOUR repo:  gh repo set-default <you>/<repo>
#     (or pass REPO=<you>/<repo>)
#
# Safe to re-run: labels are upserted, and existing milestones/issues (matched by title)
# are skipped.
set -euo pipefail

# gh prefers an "upstream" remote when picking the default repo, so allow an explicit
# override (REPO=owner/name ./scripts/github-bootstrap.sh) and refuse the upstream starter.
REPO="${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
if [[ "$REPO" == "CornCobs/configurable-map" ]]; then
  echo "Refusing to bootstrap the upstream starter repo. Run: gh repo set-default <you>/<repo>" >&2
  exit 1
fi
OWNER="${REPO%%/*}"
PROJECT_TITLE="Configurable Map — Saved Configurations"
echo "Bootstrapping $REPO"

# ---------- labels ----------
label() { gh label create "$1" --repo "$REPO" --color "$2" --description "$3" --force >/dev/null; }
label "type:feature" "1d76db" "New capability"
label "type:chore"   "c5def5" "Tooling, infra, refactor"
label "type:docs"    "0075ca" "Documentation"
label "type:bug"     "d73a4a" "Something is broken"
label "area:api"     "5319e7" "Backend API"
label "area:web"     "fbca04" "Frontend"
label "area:schema"  "0e8a16" "Shared configuration schema"
label "area:infra"   "bfdadc" "CI, Docker, repo setup"
label "area:docs"    "d4c5f9" "README, diagrams, docs/"
label "priority:p1"  "b60205" "Required by the brief"
label "priority:p2"  "fef2c0" "Nice to have"

# ---------- milestones ----------
milestone() {
  if ! gh api "repos/$REPO/milestones?state=all" -q '.[].title' | grep -Fxq "$1"; then
    gh api "repos/$REPO/milestones" -f title="$1" -f description="$2" >/dev/null
  fi
}
milestone "M1 — Foundations"               "Monorepo, Docker, CI"
milestone "M2 — Configuration API"         "Schema, DB, endpoints"
milestone "M3 — Frontend configuration UX" "Picker, editors, save"
milestone "M4 — Identity & sharing"        "Stub users, publish, share links"
milestone "M5 — Documentation & submission" "README, diagram, AI disclosure"

# ---------- project ----------
PROJECT_NUMBER="$(gh project list --owner "$OWNER" --format json -q ".projects[] | select(.title==\"$PROJECT_TITLE\") | .number" || true)"
if [[ -z "$PROJECT_NUMBER" ]]; then
  PROJECT_NUMBER="$(gh project create --owner "$OWNER" --title "$PROJECT_TITLE" --format json -q .number)"
  gh project link "$PROJECT_NUMBER" --owner "$OWNER" --repo "$REPO" >/dev/null || true
fi
echo "Project #$PROJECT_NUMBER"

# ---------- issues ----------
EXISTING="$(gh issue list --repo "$REPO" --state all --limit 500 --json title -q '.[].title')"
issue() { # title, labels(csv), milestone, body
  if grep -Fxq "$1" <<<"$EXISTING"; then echo "skip: $1"; return; fi
  url="$(gh issue create --repo "$REPO" --title "$1" --label "$2" --milestone "$3" --body "$4")"
  gh project item-add "$PROJECT_NUMBER" --owner "$OWNER" --url "$url" >/dev/null
  echo "created: $url"
}
AC=$'\n\n- [ ] Tests added/updated\n- [ ] Docs / OpenAPI updated if behaviour changed\n\nSee docs/architecture.md.'

M1="M1 — Foundations"; M2="M2 — Configuration API"; M3="M3 — Frontend configuration UX"
M4="M4 — Identity & sharing"; M5="M5 — Documentation & submission"

issue "Restructure into pnpm monorepo (apps/web, apps/api, packages/config-schema)" "type:chore,area:infra,priority:p1" "$M1" \
  "Move the starter app to apps/web unchanged, add the pnpm workspace, shared tsconfig base, lint and format setup. The app still runs with \`pnpm dev\`.$AC"
issue "Docker Compose for PostgreSQL + .env.example" "type:chore,area:infra,priority:p1" "$M1" \
  "Postgres 16 service with a healthcheck and a named volume. .env.example documents DATABASE_URL and the ports.$AC"
issue "GitHub Actions CI: typecheck, lint, test, build" "type:chore,area:infra,priority:p1" "$M1" \
  "Runs on PRs and on main. Uses a Postgres service container for API integration tests.$AC"
issue "Shared Zod Configuration v1 schema + semantic validators" "type:feature,area:schema,priority:p1" "$M2" \
  "Zod schema matching the starter's Configuration type. Validators: at least 2 ascending stops, #rrggbb colours, size between 1 and 64, unique non-empty columns, field existence and numeric checks against the dataset fields.$AC"
issue "API scaffold: Fastify, OpenAPI/Swagger UI, /health, problem+json errors" "type:feature,area:api,priority:p1" "$M2" \
  "Fastify + Zod type provider. Swagger UI at /docs. Central RFC 7807 error handler.$AC"
issue "DB schema, migrations and seed (users, dataset field snapshot, default config)" "type:feature,area:api,priority:p1" "$M2" \
  "Drizzle schema and SQL migrations with partial unique index on the default and CHECK constraints. The seed adds demo users, the landscape-trees dataset with its field snapshot, and 1 default system config.$AC"
issue "Read endpoints: default, by id, list with scope + visibility rules" "type:feature,area:api,priority:p1" "$M2" \
  "GET …/configurations/default, GET /api/configurations/:id (404 for others' private configs), GET …/configurations?scope=all|system|mine|published.$AC"
issue "POST create custom configuration" "type:feature,area:api,priority:p1" "$M2" \
  "Validated body. Always private and owned by the caller. 201 + Location. 409 on duplicate name, 422 on invalid config.$AC"
issue "Typed API client + TanStack Query; load default config on startup" "type:feature,area:web,priority:p1" "$M3" \
  "Apply configs with configure() in a useEffect keyed on the active config (not in the ref callback). Show loading and error states.$AC"
issue "Configuration picker (Standard / Mine / Shared)" "type:feature,area:web,priority:p1" "$M3" \
  "Grouped list, and selecting one applies it. The selected id is reflected in ?config=.$AC"
issue "Symbology editor: size and colour field + stops, live preview" "type:feature,area:web,priority:p1" "$M3" \
  "Numeric field pickers from layer.fields. Editable stops table. The map previews unsaved changes.$AC"
issue "Attribute table editor: show/hide + reorder columns" "type:feature,area:web,priority:p1" "$M3" \
  "Checklist of fields with up/down reorder buttons, and a live table preview.$AC"
issue "Save as dialog with name/description and validation errors" "type:feature,area:web,priority:p1" "$M3" \
  "Shows server 422/409 errors next to the fields. On success the new config becomes active and the lists refresh.$AC"
issue "Stub identity: user switcher + X-User-Id plugin" "type:feature,area:api,area:web,priority:p1" "$M4" \
  "Fastify plugin that resolves the user from the header (401 if unknown on writes). Header switcher persisted in localStorage. Clearly documented as not secure.$AC"
issue "Publish endpoint + Publish button" "type:feature,area:api,area:web,priority:p1" "$M4" \
  "POST /api/configurations/:id/publish. Owner only (403), idempotent, sets published_at. The UI shows a published badge.$AC"
issue "Share link: ?config=<id> deep link + copy button" "type:feature,area:web,priority:p1" "$M4" \
  "Opening the link as another user loads the published config. Private links show a not-found message.$AC"
issue "Export the architecture diagram + complete README" "type:docs,area:docs,priority:p1" "$M5" \
  "README sections: overview, architecture, setup, API docs, assumptions/trade-offs, limitations, improvements, AI usage."
issue "Write the README AI usage disclosure from docs/ai-usage-log.md" "type:docs,area:docs,priority:p1" "$M5" \
  "Cover tools, purposes, one accepted suggestion, one rejected or changed suggestion, and verification approach."
issue "Final review: clean-clone setup test, link check, submit" "type:chore,area:docs,priority:p1" "$M5" \
  "Fresh clone, follow the README verbatim, fix any gaps. Submit before 27 Nov 2026 18:00 SGT."

# ---------- board status columns ----------
# New boards only have Todo / In Progress / Done; add Backlog and In Review.
PROJECT_ID="$(gh project view "$PROJECT_NUMBER" --owner "$OWNER" --format json -q .id)"
status_options() {
  gh project field-list "$PROJECT_NUMBER" --owner "$OWNER" --format json \
    -q '.fields[] | select(.name=="Status") | .options[].name'
}
STATUS_FIELD_ID="$(gh project field-list "$PROJECT_NUMBER" --owner "$OWNER" --format json -q '.fields[] | select(.name=="Status") | .id')"
if ! status_options | grep -Fxq "Backlog"; then
  # Replaces the option list. Safe here: it only runs on a fresh board.
  gh api graphql -f field="$STATUS_FIELD_ID" -f query='
    mutation($field: ID!) {
      updateProjectV2Field(input: {fieldId: $field, singleSelectOptions: [
        {name: "Backlog",     color: GRAY,   description: "Planned, not yet ready"},
        {name: "Todo",        color: BLUE,   description: "Ready to start"},
        {name: "In Progress", color: YELLOW, description: "Being worked on"},
        {name: "In Review",   color: PURPLE, description: "PR open"},
        {name: "Done",        color: GREEN,  description: "Merged"}
      ]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } }
    }' >/dev/null
fi
option_id() {
  gh project field-list "$PROJECT_NUMBER" --owner "$OWNER" --format json \
    -q ".fields[] | select(.name==\"Status\") | .options[] | select(.name==\"$1\") | .id"
}
BACKLOG_ID="$(option_id Backlog)"; TODO_ID="$(option_id Todo)"

# Give items with no status a starting column: M1 issues go to Todo, the rest to Backlog.
gh project item-list "$PROJECT_NUMBER" --owner "$OWNER" --limit 500 --format json \
  -q '.items[] | select(.status == null or .status == "") | "\(.id) \(.milestone.title // "")"' |
while read -r item_id milestone_title; do
  opt="$BACKLOG_ID"; [[ "$milestone_title" == M1* ]] && opt="$TODO_ID"
  gh project item-edit --id "$item_id" --project-id "$PROJECT_ID" \
    --field-id "$STATUS_FIELD_ID" --single-select-option-id "$opt" >/dev/null
done

echo "Done. Open the board: gh project view $PROJECT_NUMBER --owner $OWNER --web"
