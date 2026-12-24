# Release a version: Requirements

## Goal
`/slashforge-release` creates a version and its tag.

## Problem
Today `/slashforge-release` only deploys: it creates no version or tag, although its name says it does.
It is not on npm yet, so it can change without breaking anyone.

## Behaviour

`/slashforge-release [patch|minor|major]`
- Starts from the base branch, clean and in sync, and runs the tests.
- Proposes the next version from the commits since the last tag; the user confirms it.
- Updates the version file and changelog, then creates and pushes the tag, after a second yes that shows
  the exact commands. A repo with no version file gets the tag only.
- Where changes reach the base branch through pull requests, the version change goes through one and the
  tag is made on the merged commit; running the command again picks up there.
- Says so first when merging a version change, or pushing a tag, publishes or deploys by itself.
- Deploys nothing and publishes nothing.

SlashForge has no deploy command for now. Setup no longer asks about deploy commands, and
`/slashforge-investigate` no longer reads a release record.

Setup records the repo's own branching strategy, and GitHub Flow when there is no clear one.

## Constraints & out of scope
- Runs only when the user types it.
- Out of scope: deploying, a `/slashforge-deploy` command, a GitHub Release, publishing a package, this
  repo's own `/cut-release`, and publishing a new SlashForge version.

## Success criteria
- [ ] Release creates the version and tag behind two yeses and runs no deploy command, checked by tests.
- [ ] Setup never asks for deploy commands and investigate reads no release record, checked by tests.
- [ ] A live run releases a version in a practice project.
- [ ] The docs site, README and CHANGELOG describe it.
