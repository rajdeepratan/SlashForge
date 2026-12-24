# non-npm-audit — Plan

## Approach
Rewrite Track A of the security guide as a table of dependency files, safe commands and blocking rules, with
"not scanned" for everything else, and point the workflow, review flow and docs at it.

## Global constraints
- No new parsers and no runtime dependencies. `slashforge-audit.js` is unchanged.
- Never install an audit tool. A failed run is never a pass.
- Reviewing someone else's PR never builds or runs that project's code.
- Guides stay within their line limits. The workflow guide gains no lines.
- No version bump or release.

## Design
- **Options considered**
  - A table in the security guide: no new code; the agent reads each tool's output.
  - A parser per tool: deterministic, but code for tools that cannot all be run here.
  - `osv-scanner` for everything: one command, but rarely installed.
- **Decision** — the table. It meets R6 with the least to maintain, and uses exit codes where the docs define them.
- **Interfaces** — each changed dependency file yields one line: `Dependencies: passed (<file>)`,
  `Dependencies: blocked (<file>: <package> <id>)` or `Dependencies: not scanned (<file>: <reason>)`.

| File | Command | Blocks on |
|---|---|---|
| `package-lock.json`, `npm-shrinkwrap.json` | `npm audit --json` and the helper | High, Critical |
| `yarn.lock` (v1) | `yarn audit` | exit code has 8 (high) or 16 (critical) |
| `yarn.lock` (v2+) | `yarn npm audit --all --recursive --severity high` | a reported finding |
| `pnpm-lock.yaml` | `pnpm audit --audit-level high` | exit 1 with a report |
| `requirements*.txt`, every line pinned with `==` | `pip-audit --no-deps --disable-pip -r <file>` | any finding (no severity) |
| `Cargo.lock` | `cargo audit --file <path>`, run outside the project | High, Critical, no severity |
| `go.mod`, `go.sum` | `govulncheck ./...` | any finding |
| `Gemfile.lock` | `bundle-audit check --update --gemfile-lock <file>` | High, Critical, no criticality |

- **Why those commands** (from each tool's docs): plain `pip-audit -r` is equivalent to `pip install -r`;
  `cargo audit` with no lockfile generates one and can execute project code. `govulncheck`'s docs do not say
  whether it builds code, so it is not run in a PR review.
- **PR review** — copy only the lockfile and a trimmed manifest (name, version, dependency lists) into an empty
  temporary folder and audit there, so no project config (`.yarnrc.yml`, `.pnpmfile.cjs`, `.npmrc`) is picked up.

## Files
- Modify `templates/slashforge-workflow-security.md` — Track A and the gate.
- Modify `templates/slashforge-workflow.md`, `templates/slashforge-workflow-review-pr.md`,
  `templates/slashforge/request-review.md`, `templates/slashforge/review-pr.md` — one-line pointers.
- Modify `test/spec-features.test.js`; regenerate `test/fixtures/claude-render`.
- Modify `README.md`, `CHANGELOG.md`, `docs/src/content/docs/` pages that describe the review.

## Risks & edge cases
- The agent reads tool output, so only npm is deterministic by code.
- A `package.json` changed with no lockfile: not scanned.
- `pyproject.toml`, `poetry.lock`, unpinned requirements: not scanned.
- Commands come from tool docs; only npm can be run here, so the others are untested.

## Test strategy
Guide tests for the table, the catch-all, the pnpm trigger, no auto-install, failed runs, review isolation and
the PR body; `npm test`; docs build and checks; code review; one live run with `pip-audit` absent.
