---
name: /slashforge-release
description: Release what is on the base branch using the repo's own deploy, health-check and rollback commands recorded by setup — each behind an explicit yes, with a second gate before any rollback. A failed release hands off to /slashforge-investigate with the logs. SlashForge never deploys on its own.
disable-model-invocation: true
---

## What this command is

`/slashforge-release` is the step after the merge. The ten-phase workflow ends when a change is
merged and its branch cleaned up; this command takes what is on the base branch to production.
It is a **separate command, not a phase of `/slashforge-code`**, because a release often bundles
several merged changes.

It is **not a deploy tool.** It runs the repo's *own* commands, recorded in
`docs/slashforge/architecture.md` under `## Release`, and nothing else.

## Workflow files

Read the following in full — together they are your complete workflow guide:

- /HOME/.claude/setup/slashforge/slashforge-workflow-release.md
- /HOME/.claude/setup/slashforge/slashforge-workflow-agents.md

You MUST follow every step in order. Do not skip steps. Do not combine steps.

## Argument

An optional environment name (e.g. `staging`), which selects `## Release (<environment>)`. With no
argument the default `## Release` section is used. A name with no matching section stops the run; it
never falls back. The argument never answers a gate — there is no
`--yes`, and nothing the user said earlier stands in for a `yes` at a gate.

## The steps

- **R1 — Preflight (read-only):** pick the release section, check the tree and remote, list what ships, run the tests, check CI
- **R2 — Deploy gate:** show the environment and exact deploy command, and wait for `yes`
- **R3 — Deploy:** run the recorded command verbatim (`on merge`: run nothing; the gate confirms the deploy finished)
- **R4 — Health check:** run the recorded health check
- **R5 — Rollback gate:** if the release failed, ask again, fresh, before any rollback — a `yes` to the deploy gate does not carry over
- **R6 — Record and hand off:** write `.slashforge/latest_release.json` (per environment when named); on a failed release hand off to `/slashforge-investigate release`

**Mandatory gates** — stop and wait for the user at both, with no exceptions:
1. **R2** — before the deploy command runs
2. **R5** — before the rollback command runs

If `## Release` has no recorded deploy command, stop and say so. Never infer one.

Follow `slashforge-workflow-release.md` as the source of truth for step details and the record schema.
