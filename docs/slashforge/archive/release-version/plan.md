# Release a version: Plan

## Design
- The release guide and command are rewritten; the deploy flow is removed (it stays in git history).
- Branch `feat/release-version` from `main`. The gate hook (R4) waits on `feat/enforced-gates`.

## Steps
1. Write failing tests for the two gates, resume after a PR, no deploy, and setup and investigate.
2. Rewrite `slashforge-workflow-release.md` and `slashforge/release.md`.
3. Remove the deploy questions and `## Release` section from setup, spec home and investigate.
4. Regenerate the pinned Claude render.
5. README, docs site, CHANGELOG.

## Checks
`npm test`, docs build and checks, code review, a live release in a practice project.
