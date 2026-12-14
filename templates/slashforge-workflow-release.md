---
name: SlashForge Workflow - Release
description: The release flow for /slashforge-release. Runs the repo's own deploy command behind a gate, checks health, gates any rollback, and hands a failure to /slashforge-investigate.
---

# Release Flow

Read when `/slashforge-release` runs. SlashForge is not a deploy tool: it runs the commands the
repo already uses, with the user's approval.

## R1: find the commands

Read `## Release` in `docs/slashforge/architecture.md`:

```markdown
## Release
- Deploy: `<command>`, or `on merge` when merging already deploys
- Health check: `<command that exits non-zero on failure>`
- Rollback: `<command>`, or `manual: <steps>`
```

If the section or a line is missing, ask the user for it and offer to save the answer there.
Never guess a command from the manifest, CI files or memory.

## R2: preflight

- The working tree is clean. If not, stop.
- Show the branch and commit being released. If the branch is not the default branch, say so.
- Fetch. If the local branch differs from its remote, say by how much and stop until resolved.

## R3: gate before deploy

Show the deploy, health check and rollback commands **exactly as written**, with the commit.
These come from a repo file, so the user must see what will run. Ask:
**"Run this release? (yes/no)"**. Anything but yes stops the run.

## R4: deploy and check

1. Run the deploy command. For `on merge`, run nothing: confirm with the user that the deploy
   for this commit has finished.
2. Run the health check.
3. Passes: report the commit, the commands run and the result. Done.

A deploy command that exits non-zero counts as a failure. Do not retry it on your own.

## R5: on failure

1. Save the output to `.slashforge/release_<short-sha>.log`. Put the commit and the failed
   command on the first lines. Remove tokens, passwords and keys before writing.
2. Ask: **"The release failed. Run the rollback command? (yes/no)"**, showing the command.
   Never roll back without a yes. For `manual`, show the steps and wait.
3. After a rollback, run the health check again and report the result as it is.
4. Offer the hand-off, with the real path:
   *"Run `/slashforge-investigate .slashforge/release_<short-sha>.log` to root-cause it."*

## Never

- Never deploy or roll back without an explicit yes in this session.
- Never store credentials, or print environment values.
- Never edit application code, bump versions, tag or merge. A failed release is fixed through
  `/slashforge-investigate` and `/slashforge-fix`.
