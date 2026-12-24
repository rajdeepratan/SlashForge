---
title: /slashforge-release
description: Create the next version and its tag from your base branch, each behind an explicit yes. It deploys nothing.
---

```
/slashforge-release
/slashforge-release [patch|minor|major]
/slashforge-release withdraw <version>
```

:::note
Using Cursor or Codex? Pick your agent in the header and every command on this page
changes with it. See [Hosts](/slashforge/reference/cli#hosts) for what else differs.
:::

The step after the merge. [`/slashforge-code`](/slashforge/commands/slashforge-code) ends when a
change is merged and its branch cleaned up; this command turns what is on the base branch into a
version: the number, the changelog entry and the tag.

It is a separate command rather than a phase of `/slashforge-code` because a release often bundles
several merged changes.

## The flow

1. **Preflight (read-only).** Checks you are on a clean, up-to-date base branch, finds your version
   file and last tag, lists the commits, runs your tests, reports CI, and reads your CI settings to see
   what a release triggers.
2. **Version gate.** Proposes the next version and a dated changelog entry, then waits for `yes`.
3. **Version change.** Updates the version file and changelog on a `release/` branch. Where your base
   branch needs a pull request, it opens one and stops: merge it, check out the base branch and pull, then run the command again.
4. **Tag gate.** Shows the exact tag and push commands, then waits for `yes`.

A repository with no version file gets the tag only.

## Two gates, no exceptions

| Gate | Asked | On `yes` |
|---|---|---|
| Version | before any file changes | the version change is made |
| Tag | before the tag is created | the tag is created and pushed |

Only a `yes` to that question counts. Silence, a question, "go ahead" said earlier or a flag are all a
no, and the first `yes` never carries over to the second. The command also never starts on its own.

## When a release does more than tag

In some repositories merging a version change, or pushing a tag, publishes a package or deploys by
itself. The command reads your CI settings for that and says so in the question, before you answer.

## Withdraw a release

If a release turns out broken, `/slashforge-release withdraw 1.4.0` records it under
that version's changelog entry:

```text
## [1.4.0] - 2026-12-20
Withdrawn 2026-12-24: login failed for new users. Rolled back to 1.3.2.
```

It asks why and what you went back to, shows the line, and waits for `yes`. It only
records: it does not revert code or roll anything back, and it never moves or
deletes a tag, so the next release still counts up from the last one.

## What it never does

- Deploy, run a health check or roll back. SlashForge has no deploy command.
- Publish a package or create a GitHub Release
- Move or delete an existing tag, force-push, or merge its own pull request
