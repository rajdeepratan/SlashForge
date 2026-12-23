---
name: SlashForge Workflow — Risky Changes
description: Which changes are risky (authentication, permissions, payments, personal data, secrets, database migrations, CI, release) and why they always run on the full path. Read by /slashforge-code and /slashforge-fix at intake and again before verification.
---

# Risky Changes

A risky change always runs on the **full path**: brainstorm, a full plan with an approved **Design**
section, and the full Phase 7 review. There is **no override**.

## What is risky

| Area | For example |
|---|---|
| authentication | sign-in, sessions, tokens, password reset |
| permissions | roles, access checks, who may see or do something |
| payments | charging, refunds, prices, invoices |
| personal data | collecting, storing, exporting, deleting or logging it |
| secrets | keys, credentials, how they are loaded or stored |
| database migrations | schema changes, data backfills |
| CI | pipeline files and the scripts they run |
| release or deploy | deploy and rollback scripts, publish settings, versioning |

- Judge **what the change does** and what it touches, not only file names or the words used to ask.
  "Let support delete users" changes permissions without saying so.
- If you are unsure whether it is risky, treat it as risky.
- A change only to comments or documentation in these areas is not risky.

## When to check

1. **At intake**, before classifying the task and before any plan.
2. **Before verification**, against the files actually changed since `baseline_commit`.

Name the area you found, so the user knows why the path changed:
*"This changes permissions, so it runs on the full path."*

## What each path does

| Started with | On a risky change |
|---|---|
| `/slashforge-code` | Never trivial: take the full path |
| `/slashforge-code -quick`, or a `quick` or `trivial` reply | Say why, then drop the lean overrides and take the full path |
| `/slashforge-fix` | Stop and ask the user to type `/slashforge-code <issue-slug>` |

`/slashforge-code <issue-slug>` reads the same investigation, so nothing is retyped. The fix still
starts with a failing regression test (`slashforge-debug` at Phase 5).

`/slashforge-refactor` and `/slashforge-test` are not covered: neither is allowed to change behaviour.

## Found late

A lean, trivial or fix run can turn out to be risky once the files are open. Do not verify or push it.
Say what you found, then go back to Phase 1 on the full path (`/slashforge-fix`: stop and hand over,
as above). Leave the code already written on the branch; the full plan covers it.
