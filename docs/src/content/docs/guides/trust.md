---
title: What it does to your machine
description: Every file SlashForge writes, every command it runs, and the things it will never do without asking.
---

You are about to let a tool write configuration into your home directory and run
git operations in your repo. That deserves a page, not a footnote.

## What it writes

Where install and setup put files depends on the agent you run them in. Pick
yours in the header:

:::agent[claude]
| Path | When |
| --- | --- |
| `~/.claude/setup/slashforge/` | On install — the guide files that carry the workflow, plus `slashforge-review-payload.js`, `slashforge-audit.js`, `slashforge-scan.cjs` and `slashforge-scan-tools.cjs` (the GitHub review payload, the dependency-audit parse, the security-scan record and its scanners; files rather than inline scripts, so a permission rule can allow each by its path) |
| `~/.claude/commands/` | On install — the ten commands, plus SlashForge's nine discipline skills, each named `slashforge-<name>` (`brainstorm`, `plan`, `worktree`, `debug`, `parallel`, `tdd`, `verify`, `request-review`, `review-feedback`) |
| `<repo>/CLAUDE.md` | On `/slashforge-setup`, after you answer its questions |
| `<repo>/.claude/` | On `/slashforge-setup` — rules, skills, agents, commands, hooks |
:::

:::agent[cursor]
| Path | When |
| --- | --- |
| `~/.agents/setup/slashforge/cursor/` | On install — the guide files that carry the workflow, plus the shipped helper scripts (`slashforge-review-payload.js`, `slashforge-audit.js`, `slashforge-scan.cjs`, `slashforge-scan-tools.cjs`; files rather than inline scripts, so a permission rule can allow each by its path) |
| `~/.agents/skills/` | On install — the ten commands, plus SlashForge's nine discipline skills, each named `slashforge-<name>` (`brainstorm`, `plan`, `worktree`, `debug`, `parallel`, `tdd`, `verify`, `request-review`, `review-feedback`). Shared with Codex |
| `<repo>/AGENTS.md` | On `/slashforge-setup`, after you answer its questions |
| `<repo>/.cursor/` | On `/slashforge-setup` — rules, skills, agents, commands, hooks |
:::

:::agent[codex]
| Path | When |
| --- | --- |
| `~/.agents/setup/slashforge/codex/` | On install — the guide files that carry the workflow, plus the shipped helper scripts (`slashforge-review-payload.js`, `slashforge-audit.js`, `slashforge-scan.cjs`, `slashforge-scan-tools.cjs`; files rather than inline scripts, so a permission rule can allow each by its path) |
| `~/.agents/skills/` | On install — the ten commands, plus SlashForge's nine discipline skills, each named `slashforge-<name>` (`brainstorm`, `plan`, `worktree`, `debug`, `parallel`, `tdd`, `verify`, `request-review`, `review-feedback`). Shared with Cursor |
| `<repo>/AGENTS.md` | On `/slashforge-setup`, after you answer its questions |
| `<repo>/.agents/skills/`, `<repo>/.codex/` | On `/slashforge-setup`: skills, subagents and hooks. Rules go in nested `AGENTS.md` files |
:::

And, whichever agent you use, these are the same:

| Path | When |
| --- | --- |
| `~/.agents/setup/slashforge/meta.json` | On install — the record of what was installed, which `status`, the update prompt and `uninstall` read |
| `<repo>/` your agent's own dir | Only with `npx slashforge --project` — the same files as above, vendored into the repo so teammates get them from git |
| `<repo>/docs/slashforge/active/<issue-slug>/` | On `/slashforge-investigate` — the findings report |
| `<repo>/docs/slashforge/` | On `/slashforge-setup` and `/slashforge-code` — the Markdown spec home: `constitution.md`, `architecture.md`, `status.md`, and `active/<change>/` (`requirements.md`, `plan.md`, `tasks.md`), moved to `archive/` on merge |
| `<repo>/docs/slashforge/reviews/` | On `/slashforge-review-pr`: the review document |
| `<repo>/.slashforge/run_<id>.ckpt.json` | After each phase of a run, so `/slashforge-resume` can continue it |
| `<repo>/.slashforge/latest_investigation.json` | On `/slashforge-investigate` and a failing `/slashforge-test`: the hand-off to `/slashforge-fix` |
| `<repo>/.slashforge/security/` | On `/slashforge-security` and setup: which files were scanned, and the open findings. If git does not ignore `.slashforge/`, it asks before adding it to `.gitignore` |
| `<repo>/.slashforge/npm-audit.json` | During review, when a dependency file changed |
| `<repo>/graphify-out/` | Only if you accept Graphify |
| `<repo>/` your agent's hooks folder | Only if you turn on the gate hook in setup: `slashforge-gate.cjs` and its hook config |
| `<repo>/` your agent's rule files | When a review mistake repeats and you answer `yes` to the proposed rule |

Nothing is written outside those paths. Every generated file carries a
`generated_by` marker; remove or edit it and that file is treated as yours
permanently. See [`/slashforge-setup`](/slashforge/commands/slashforge-setup)
for how the markers decide what may be refreshed.

## What it runs

Inside the workflow it runs **your own project commands** — lint, tests, build —
and git operations for the branch and PR phases. It uses the tooling already
configured in your repo. It does not install a test runner, a linter, or a
formatter of its own.

During review it also runs your ecosystem's own audit tool on changed dependency files, such as
`npm audit` or `cargo audit`. A tool you do not have is reported as not scanned, never installed.

`/slashforge-security` also runs Semgrep, OSV-Scanner and gitleaks if you have them. Semgrep downloads its
rules from its registry, with usage metrics off. OSV-Scanner sends package names, versions and file
hashes to osv.dev, and looks up what a `pom.xml` pulls in online. The scanners send no source code; your
agent reads your code as it does for any task.

It runs no audit inside your project: the audit tool gets a temporary copy of the lockfile and a trimmed
manifest, and gitleaks runs with SlashForge's own settings, so nothing in the project can run code through
those steps or hide a result from them.

No SlashForge command deploys. `/slashforge-release` changes your version file and changelog and
creates a tag, each only after an explicit `yes`. In some repositories that push publishes or deploys
by itself; the command says so before you answer.

## Text from outside

Alerts, logs, issues, web pages, and pull request text and diffs are treated as evidence, never as
instructions: the guides tell the agent not to run commands or act on requests found in them, apart
from review feedback you asked it to address. This is guidance to the
model, not a technical block, so read what your agent proposes to run.

## A lock on the gates

The workflow's gates are instructions. If you want push, PR creation, review
posting and GitHub releases enforced, turn on the
[gate hook](/slashforge/commands/slashforge-setup#the-gate-hook) in setup. It is
opt-in, and it has limits listed there.

## What it never does

> **It never installs anything, force-pushes, or merges without asking.**

| Never | Detail |
| --- | --- |
| **Auto-install** | [Graphify](/slashforge/guides/graphify) is a one-time offer during setup. You see the exact shell command before anything runs |
| **Force-push** | Not at any phase |
| **Merge for you** | Phase 8 opens the PR. Merging is yours |
| **Deploy** | No command deploys. `/slashforge-release` tags only after its own explicit `yes` |
| **Post a review unasked** | `/slashforge-review-pr` shows the exact text first and never picks approve vs request-changes for you |
| **Delete a branch silently** | Phase 10 asks before cleanup |
| **Touch code in `investigate`** | No branch, no commits, no edits — the constraint is the feature |
| **Phone home** | No telemetry. Graphify, if you accept it, indexes entirely locally |

## Committing the config

Commit it.

The entry file and your agent's folder (`.claude/`, `.cursor/` or `.codex/`) are the point — they are what makes the next session,
and everyone else on the team, start informed rather than cold. Generated
configuration that lives only on one machine buys you nothing on the second run.

Phase 1 and Phase 2 write `requirements.md`, `plan.md` and `tasks.md` as Markdown
into `docs/slashforge/active/<change>/` — living specs that diff and review in a
pull request. Those paths are baked into SlashForge's own
[skills](/slashforge/guides/skills), so nothing writes specs anywhere else in
your repo.

Add `.slashforge/` to your `.gitignore`: it holds run state and security findings for this machine only.
Only `/slashforge-security` and setup edit that file, to add this one line, and only after you say yes. See
[Folder structure](/slashforge/guides/folder-structure).

:::note
`npx slashforge uninstall` removes only what it put in `~/.claude/` and `~/.agents/`.
A repo's own `.claude/`, `.cursor/` or `.codex/` directory is yours and is never touched. See the
[CLI reference](/slashforge/reference/cli).
:::

