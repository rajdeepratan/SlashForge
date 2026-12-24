---
name: /slashforge-release
description: Create the next version and its tag from the base branch — proposes the version, updates the version file and changelog (through a pull request where the repo needs one), then creates and pushes the tag. Each step behind an explicit yes. Deploys nothing.
disable-model-invocation: true
---

## What this command is

`/slashforge-release` creates the next version of what is on the base branch: the version number, the
changelog entry and the tag. It is a **separate command, not a phase of `/slashforge-code`**, because a
release often bundles several merged changes. It deploys nothing and publishes nothing.

## Workflow files

Read the following in full — together they are your complete workflow guide:

- /HOME/.claude/setup/slashforge/slashforge-workflow-release.md
- /HOME/.claude/setup/slashforge/slashforge-workflow-agents.md

You MUST follow every step in order. Do not skip steps. Do not combine steps.

## Argument

An optional `patch`, `minor` or `major`, or `withdraw <version>` to record a pulled release (the Withdraw\nsection of the guide, which replaces the steps below). Without it the version is proposed from the commits. The argument
never answers a gate — there is no `--yes`, and nothing the user said earlier stands in for a `yes`.

## The steps

- **R1 — Preflight (read-only):** base branch clean and in sync, version file, last tag, commits, tests, CI, and what runs by itself
- **R2 — Version gate:** propose the version and changelog entry, and wait for `yes`
- **R3 — Version change:** on a `release/` branch, through a pull request where the repo needs one
- **R4 — What will be tagged:** the merged commit; never an existing tag
- **R5 — Tag gate:** show the exact tag and push commands, and wait for `yes`
- **R6 — Report**

**Mandatory gates** — stop and wait for the user at both, with no exceptions:
1. **R2** — before any file changes
2. **R5** — before the tag is created or pushed

Follow `slashforge-workflow-release.md` as the source of truth for step details.
