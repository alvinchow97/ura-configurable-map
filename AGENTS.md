# AGENTS.md

Rules for **any** AI coding agent working in this repo (Claude Code, Codex, Copilot,
Cursor, …). Claude Code also reads `CLAUDE.md`, which imports this file.

## Workflow: every change goes through a PR

**Never commit or push to `main`.** This includes docs, config and one-line fixes. The
repo owner reviews and merges every PR. Agents open PRs; they never merge them.
(Branch protection isn't available on a private GitHub Free repo, so this rule is
enforced by convention, not by GitHub.)

Repo: `alvinchow97/ura-configurable-map`. Board: Projects #2, "Configurable Map — Saved
Configurations", with columns Backlog → Todo → In Progress → In Review → Done.

1. **Issue first.** Every change maps to one issue. If none exists, create one with
   `gh issue create` (with labels and a milestone) and add it to board #2. Scope
   creep spotted along the way becomes a new issue, not part of the current PR.
2. **Branch from an up-to-date main:** `git switch main && git pull`, then
   `git switch -c <type>/<issue#>-<slug>`, where type is `feat`, `fix`, `chore` or `docs`
   (e.g. `feat/7-default-config-endpoint`). Move the issue to **In Progress**.
3. **Commit** with Conventional Commits that reference the issue,
   e.g. `feat(api): add publish endpoint (#15)`. Keep commits focused, and run the checks
   from `CLAUDE.md` (build, lint, test) before pushing.
4. **Log AI usage** in the same PR: append an entry to `docs/ai-usage-log.md` (see below).
5. **Open the PR:** `git push -u origin <branch>` then `gh pr create`.
   - The title is a Conventional Commit summary.
   - The body follows `.github/pull_request_template.md`, starting with `Closes #<n>`,
     and includes how to verify and the AI log entry ID.
   - One issue per PR. Move the issue to **In Review**.
6. **Stop and hand over** for review. Address review comments by pushing new commits
   to the same branch. Don't force-push once a review has started.
7. **After the owner merges:** the merge closes the issue. **Move it to Done on the board
   yourself:** the board's built-in "Item closed → Done" automation isn't enabled (found in
   #19). Before the next task, `git switch main && git pull`, and delete the local branch.
   GitHub deletes the remote branch automatically on merge.

PRs that depend on an unmerged PR should say so in the body ("Depends on #<n>") and,
if they need its changes, branch from it. Rebase onto main once it merges.

Dependabot opens its own PRs, which follow the same rule: the owner reviews and merges.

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
