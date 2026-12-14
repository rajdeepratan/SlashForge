---
name: /slashforge-release
description: Release what is merged, using the repo's own deploy, health check and rollback commands. Gated before deploy and before rollback. A failure hands off to /slashforge-investigate.
---

## What this command is

`/slashforge-release` covers the step after merge. It runs the commands recorded in
`docs/slashforge/architecture.md`, checks the result, and stops for you before anything
touches a running system. It is separate from `/slashforge-code` because one release often
carries several merges.

## Step 0: argument

The argument is optional: a target environment such as `staging`. With one, use the
`## Release (<environment>)` section. If that section is missing, ask for its commands and
never fall back to another environment's.

## Workflow files

Read the following in full:

- /HOME/.claude/setup/slashforge/slashforge-workflow-release.md

You MUST follow R1 to R5 in order.

**Mandatory gates**, in every case:
1. **R3**: before the deploy
2. **R5**: before any rollback
