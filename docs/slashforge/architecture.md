# SlashForge — Architecture

How the kit is built and how its pieces fit. Refreshed from codebase exploration;
update it as the system grows. For the hard constraints see `constitution.md`.

## What SlashForge is

A zero-dependency Node CLI, published on npm as `slashforge`, that installs
spec-driven workflow slash commands into AI coding-agent hosts (Claude Code,
Cursor, Codex). The product is the content under `templates/`; `bin/install.js`
renders and places it per host.

## Tech stack

| Concern | Choice |
|---|---|
| Language / runtime | Node.js ≥ 24, CommonJS |
| Runtime deps | None (Node built-ins only) |
| Tests | `node:test` + `node:assert`, run with `npm test` |
| Docs site | Astro 7, ESM, in `docs/` (separate workspace with its own deps) |
| CI / release | GitHub Actions — `ci.yml`, `auto-release.yml`, `publish.yml` |

## The installer (`bin/install.js`)

A single CommonJS file, no build step. Responsibilities:

- **Target resolution** — resolves one of four targets, each with a render profile:
  - `claude` → `~/.claude`
  - `cursor`, `codex` → their own guide folder under `~/.agents/setup/slashforge`
  - `skills` → the host-neutral skill set under `~/.agents/skills` (read by both Cursor and Codex)
  A profile names which per-host **target blocks** it keeps and which guides it omits (`TARGETS`).
- **Template validation** — `parseFrontmatter` / `validateTemplates` reject malformed frontmatter, bad target blocks, or over-limit files before anything is written.
- **Rendering** — strips the target blocks a host doesn't use, rewrites command references to the host's sigil, and emits per-host frontmatter.
- **Atomic install** — validation happens first; a corrupt or missing template throws before any directory is created (`atomicity.test.js`).
- **Legacy cleanup** — recognises pre-5.0 `forge-*` and `claude-setup` layouts so `upgrade`/`uninstall`/`status` can clear them.
- Exports its functions/constants via `module.exports` so the test suite can unit-test them directly.

## The templates (`templates/`)

| Group | Files | Role |
|---|---|---|
| Guides | `slashforge-*.md` (`GUIDE_FILES`) | Reference docs agents read at runtime |
| Commands | `slashforge/{setup,code,investigate,fix,resume,review-pr,test,refactor,release,security}.md` (`COMMAND_FILES`) | User-typed entry points; drive `meta.json` + `status` |
| Disciplines | `slashforge/{brainstorm,plan,debug,tdd,verify,request-review,review-feedback,worktree,parallel}.md` (`SKILL_FILES`) | Workflow disciplines invoked on the user's behalf |
| Setup dispatch | `agents/setup.md` | The Cursor and Codex `setup` skill, which hands over to the setup flow in the host's guide folder |
| Assets | `slashforge-*.js` and `slashforge-*.cjs` (`ASSET_FILES`) | Copied verbatim, no frontmatter |

### Target blocks

Host-specific wording lives inline, fenced by `<!--target:x-->…<!--/target-->`.
Valid names: `claude`, `agents`, `cursor`, `codex`, `neutral`. Every open token has
a matching close; this is the single most-tested surface in the repo.

### The gate hook

`slashforge-gate.cjs` is installed with the guides and does nothing until `/slashforge-setup` copies it into a
repo, on request. It matches the text of a shell command and asks (Claude Code) or blocks (Cursor, Codex)
before a push, pull request, review post or GitHub release. `slashforge-gate.md` holds the host wiring.

### The security scan record

`slashforge-scan.cjs` keeps which files `/slashforge-security` has reviewed, by content hash, in the
user's `.slashforge/security/`. It hands files out by number, so a file name from the repo is never typed
into a shell. `slashforge-workflow-scan.md` holds the flow, shared by the command and setup.

### The pinned render

`test/fixtures/claude-render` is a byte-for-byte snapshot of a Claude install.
`claude-render.test.js` diffs against it; `scripts/snapshot-claude-render.js`
regenerates it when a change to Claude output is intended.

## Tests (`test/`)

`node:test` files cover frontmatter parsing, target-block integrity, line limits,
atomicity, version comparison, upgrade/uninstall, the pinned render, the
shipped command set, the workflow's wording per host, the gate hook, the security scan script and the evals scorer. Docs-only tests (needing `unist-util-visit`) run from the
`docs/` workspace in CI.

## Docs site (`docs/`)

A separate Astro 7 workspace. Build runs `sync:changelog` (generates the changelog
page from the root `CHANGELOG.md`), then `astro build`, then pagefind. CI builds it
and runs the `.github/scripts/check-docs-*.mjs` checks (links, per-target markup,
table width, a11y, and facts-match-`package.json`). See `docs/CLAUDE.md` and
`docs/.claude/rules/astro-docs.md`.

## Commands

| Task | Command |
|---|---|
| Run all tests | `npm test` |
| Run one test file | `node --test test/install.test.js` |
| Preview an install without writing | `node bin/install.js --dry-run` |
| Regenerate the pinned Claude render | `node scripts/snapshot-claude-render.js` |
| Install docs dependencies (from `docs/`) | `npm ci` |
| Run or build the docs site (from `docs/`) | `npm run dev`, `npm run build` |
| Check the built docs (from `docs/`) | `node ../.github/scripts/check-docs-<name>.mjs` |

There is no lint step.

## Evals

`evals/tasks/` holds four fixed tasks (`quick-change`, `full-feature`, `fix-bug`, `add-tests`), used to
compare two SlashForge versions before a release. The agent run is manual; `scripts/evals.js`
builds the sandboxes and scores them. Neither is published to npm. See `evals/README.md`.

```bash
node scripts/evals.js prepare all --out <dir>
node scripts/evals.js score <dir> --version <v> --out <result.json>
node scripts/evals.js compare <old.json> <new.json>
```

## Files the workflow writes

**`.slashforge/`** is machine-local run state and is gitignored.

| File | Holds |
|---|---|
| `run_<id>.ckpt.json` | Run checkpoint and metrics, read by `/slashforge-resume` |
| `latest_investigation.json` | Hand-off from investigate (or test) to `/slashforge-fix` |
| `npm-audit.json` | Audit output used by the security review |
| `security/` | The security scan's record of reviewed files and its findings |

**`docs/slashforge/`** is committed. It holds `constitution.md`, this file and `status.md`, plus one folder
per change: `active/<change-slug>/` while it is being built, moved to `archive/<change-slug>/` on merge.
A change holds `requirements.md`, `plan.md`, `tasks.md` and `proof.md` (or `investigation.md`), and gains
`summary.md` when archived. Pull request reviews are saved in `reviews/`.

## Release flow

1. Bump `package.json` on a `release/<version>` branch; finalize `CHANGELOG.md`.
2. Merge to `main`.
3. `auto-release.yml` (push to `main` touching `package.json`) creates the GitHub release if the version is new,
   then starts `publish.yml`.
4. `publish.yml` (also runs on a release published by hand) runs tests and publishes to npm via OIDC trusted publishing — no token.

See `/cut-release` for the guided sequence.

## Design decisions

Lasting decisions copied from each merged change's plan (see `slashforge-spec-home.md`).

- **adlc-gap-closure** (2026-12-23) — Design is a section of `plan.md`, not an eleventh phase. Why: it keeps ten phases and four gates; the Phase 3 gate already approves the plan, so it approves the Design with it.
- **adlc-gap-closure** (2026-12-23) — Release is its own command, `/slashforge-release`, not Phase 11 of `/slashforge-code`. Why: a release often bundles several merged changes, and it needs its own two gates.
- **adlc-gap-closure** (2026-12-23) — Monitoring is supplied, not built in. Why: the user or their alerting tool provides the alert, log or issue, which keeps the package dependency-free and daemon-free.
- **adlc-gap-closure** (2026-12-23) — Run metrics live in the checkpoint and are written to `archive/<change>/summary.md` at cleanup. Why: `.slashforge/` is gitignored, so the archive is the only place they survive.
- **adlc-gap-closure** (2026-12-23) — The eval task set lives in `evals/` + `scripts/evals.js`, outside the package `files`. Why: it is a maintainer's pre-release check, not a user feature; the agent run is manual and only fixtures and scoring are deterministic.
- **risky-changes-full-path** (2026-12-23) — The risk rule lives in one guide, `slashforge-workflow-risk.md`, applied by judgement of what a change does, not by file names or keywords. Why: one place to change, and a request like "let support delete users" never says "permissions".
- **saved-proof** (2026-12-23) — Proof lives in its own `proof.md`, written at verify, not in `requirements.md` or `summary.md`. Why: it must exist before the PR, and what was wanted stays separate from what happened.
- **release-version** (2026-12-23) — `/slashforge-release` only versions and tags; SlashForge has no deploy command. Why: versioning and deploying are different jobs, and deploying was deferred.
- **enforced-gates** (2026-12-23) — an opt-in hook matches command text and asks (Claude Code) or blocks (Cursor, Codex) before push, PR, review posting and GitHub releases. Why: gates that are only instructions can be skipped. It is not a sandbox.
- **non-npm-audit** (2026-12-23) — the audit is a table in the security guide, not a parser per tool; anything not in it is "not scanned". A PR review audits a lockfile copy with a trimmed manifest. Why: a PR must not silence or run code during its own review.
- **release-withdraw** (2026-12-23) — a withdrawn release is a dated note in the changelog, not a separate log file, and tags never move. Why: tags and the changelog already record releases.
- **review-rules** (2026-12-23) — learned rules come from findings saved in each archived `summary.md`, and only a `yes` writes one. Why: no new store, and a rule changes how every later run behaves.
- **security-scan** (2026-12-29) — a shipped script keeps a content hash for each reviewed file, not the last scanned commit. Why: a commit diff cannot say which files are still uncovered, and a rebase loses it.
- **security-scan** (2026-12-29) — one file per finding, under `.slashforge/security/findings/`. Why: its path is what `/slashforge-code` already takes, so fixing needs no new parsing.
- **security-scan** (2026-12-29) — the record and findings stay on the user's machine, and committed or symlinked state is refused. Why: findings describe open holes, and a planted record could hide files from the scan.
