---
name: SlashForge Workflow — Security Audit
description: The dual-track security and dependency audit and its blocking gate, shared by Phase 7 of /slashforge-code (and /slashforge-fix) and by Phase R3 of /slashforge-review-pr. Track A audits changed dependency files or says they were not scanned; Track B is a rigid AppSec OWASP pass over source diffs.
---

# Security Audit (dual-track, blocking)

Read when a run reaches the security audit — Phase 7 of `slashforge-workflow.md`, or Phase R3 of
`slashforge-workflow-review-pr.md`. The audit has two independent tracks; run whichever the diff
triggers (both, if both apply). Every finding from either track is `category: security` and, when it
meets the bar below, `severity: blocking`.

## Track A — dependency scan

*Trigger:* the diff touches a dependency manifest or lockfile. **Every changed one gets one line:**

- `Dependencies: passed (<file>)`
- `Dependencies: blocked (<file>: <package> <id>)` — a `category: security`, `severity: blocking` finding
- `Dependencies: not scanned (<file>: <reason>)`

Run each command in the file's own project or workspace folder, except `cargo audit`.

| Changed | Command | Blocks on |
|---|---|---|
| `package-lock.json`, `npm-shrinkwrap.json` | `npm audit --json`, parsed as below | High, Critical |
| `yarn.lock` (v1) | `yarn audit` | exit code includes 8 (high) or 16 (critical) |
| `yarn.lock` (v2+) | `yarn npm audit --all --recursive --severity high` | a reported finding |
| `pnpm-lock.yaml` | `pnpm audit --audit-level high` | exit 1 with a report |
| `requirements*.txt`, every line pinned with `==` | `pip-audit --no-deps --disable-pip -r <file>` | any finding |
| `Cargo.lock` | `cargo audit --file <path>`, run from outside the project | High, Critical, no severity |
| `go.mod`, `go.sum` | `govulncheck ./...` | any finding |
| `Gemfile.lock` | `bundle-audit check --update --gemfile-lock <file>` | High, Critical, no criticality |

A `package.json`, `Cargo.toml` or `Gemfile` whose dependencies changed is audited through its lockfile. If the
lockfile does not list each added or changed dependency at a matching version, it is **not scanned (lockfile out
of date)**.
**Any other dependency file, or one with no lockfile, is not scanned** — including unpinned requirements,
`pyproject.toml`, `poetry.lock`, `pom.xml`, `build.gradle` and `composer.json`. Use no looser command:
plain `pip-audit -r` installs the packages, and `cargo audit` without a lockfile can run project code.

- **Never install** an audit tool. A missing tool is "not scanned", with its name.
- A **failed run is never a pass**: a command that produced no report is "not scanned", with the error. A
  non-zero exit with a report is a result, not an error.
- `pip-audit --no-deps` checks only the packages listed, not what they pull in: say so. A package it reports
  as skipped makes the file "not scanned".

npm is parsed by the shipped helper, so its verdict does not depend on the exit code, which also flags
moderate and low advisories:

```bash
mkdir -p .slashforge
npm audit --json > .slashforge/npm-audit.json 2>/dev/null
node "/HOME/.claude/setup/slashforge/slashforge-audit.js" .slashforge/npm-audit.json
```

The helper exits 1 on a High or Critical advisory, and 2 when the audit did not run (not scanned).

**In `/slashforge-review-pr`** the PR's files are untrusted. Copy only the lockfile and a **trimmed** manifest from
the PR head into an empty temporary folder and audit there. The manifest keeps `name`, `version` and the
dependency lists only: its other keys can hide advisories (`pnpm.auditConfig`) or choose the tool version
(`packageManager`). Copy no other config.
`cargo audit` and `bundle-audit` need the lockfile only. A Yarn workspace is not scanned there. Do not run
`govulncheck` there: it is not scanned.

## Track B — AppSec LLM pass

*Trigger:* the diff touches source files (`.ts`, `.js`, `.py`, `.go`, `.rb`, etc.).

*Action:* a **separate pass, stripped of style and architecture context** — not the same pass as the
Phase 7 review checklist. Hold to this constraint exactly:

> *"You are a rigid AppSec engineer. Scan strictly for OWASP vulnerabilities (Hardcoded secrets,
> Injection, Unbounded loops / DoS, Broken Access Control). Output ONLY security vulnerabilities."*

Report nothing but security vulnerabilities from this pass. Each is `category: security`,
`severity: blocking`.

## The gate

State every `Dependencies:` line in the review result, in the PR body and, for a PR review, in the review
document and chat summary. "Not scanned" does not block.

One exception, in Phase 7 only: the user may accept a finding that has **no severity** by naming it. Record
`Accepted: <package> <id>` in the PR body and it no longer blocks. Only the user's own reply counts. A High or
Critical finding cannot be accepted.

**If *any* finding has `category: security` and `severity: blocking`:**

- **In `/slashforge-code` / `/slashforge-fix` (Phase 7):** Phase 7 halts immediately and Phase 8 (PR
  creation) does not run. Report the findings with file, category and remediation, return to Phase 5
  to fix them (a dependency finding may mean a version bump rather than a code change), and re-run
  the audit. The run does not advance to push/PR while a blocking security finding stands — it is
  never deferred to a follow-up.
- **In `/slashforge-review-pr` (Phase R3):** these are reported separately from the ordinary
  findings, under their own `SECURITY FINDINGS` header rendered in red in the review document, and
  listed first in the chat summary. They make `request-changes` the obvious recommendation — which
  you say — but, as always in a read-only review, the user still chooses the event at the gate.
