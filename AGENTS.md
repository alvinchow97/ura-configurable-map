# AGENTS.md

Rules for **any** AI coding agent working in this repo (Claude Code, Codex, Copilot,
Cursor, …). Claude Code also reads `CLAUDE.md`, which imports this file.

## Work tracking (GitHub Issues + Projects)

- Every change maps to a GitHub issue on the **"Configurable Map — Saved
  Configurations"** project board (planned issues are listed in `docs/backlog.md`). If
  there is no issue for the work, say so and suggest one rather than working off-board.
- Branch: `<type>/<issue#>-<slug>` (e.g. `feat/7-default-config-endpoint`).
- Commits: Conventional Commits with the issue ref, e.g. `feat(api): add publish endpoint (#15)`.
- PRs: one issue each, `Closes #<n>`, and fill in `.github/pull_request_template.md`,
  including the AI-usage section.
- Don't commit, push, open PRs, or create or modify GitHub issues or projects unless the
  user asks.

## Design source of truth

`docs/architecture.md` holds the design and the decision log (D1–D9). If a change departs
from a decision, update the log in the same PR and say why.

## AI usage log (mandatory)

The assignment requires an AI usage disclosure in the README. It must cover:
- which tools were used, and what for
- one suggestion that was accepted
- one suggestion that was rejected or substantially changed
- how the result was verified

That disclosure is built from **[`docs/ai-usage-log.md`](docs/ai-usage-log.md)**, so the
log must be kept up to date as work happens. Don't reconstruct it afterwards.

**When to add an entry:** at the end of any session or task where an AI agent produced
or materially shaped code, design, docs, tests or config that is kept in the repo. Use
one entry per task or issue, not per prompt. Pure Q&A that produced nothing kept in the
repo doesn't need one.

**How:**
1. Append a new entry at the **bottom** of the "Entries" section, using the template at
   the top of the log. IDs are sequential: `AI-001`, `AI-002`, …
2. Be specific and honest:
   - name the files or areas affected
   - say what the human changed or rejected, and why
   - say how the output was verified (tests run, manual checks, docs consulted)
   - write "not yet verified" rather than implying verification that didn't happen
3. When a suggestion is a good candidate for the README's "accepted" or "rejected"
   example, tick the matching box in the entry so it is easy to find later.
4. Reference the entry ID in the PR's AI-usage section.
5. Never put secrets, tokens, personal data, or full prompt or chat transcripts in the log.
