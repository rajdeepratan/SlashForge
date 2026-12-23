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

## The fix handover

`/slashforge-code <issue-slug>` reads the same investigation, so nothing is retyped. (A run started with
`--issue` may have no `investigation.md`: run `/slashforge-investigate` first.) When the investigation is a
bug, read `slashforge-workflow-fix.md`: the full flow keeps these safeguards from it:

- a failing regression test first (`slashforge-debug` at Phase 5), with the incident comment;
- the Phase 6 gate that fails the run when no test was added or changed;
- the `## Resolution` section in the report, and the Incident line in the PR.

Its other overrides (skipped intake, lean plan, file lock) do not apply.

If `.slashforge/run_<issue-slug>.ckpt.json` exists and holds a `baseline_commit`, a fix run already changed
code. Take `baseline_commit` and the branch from it: switch to that branch (stop if you cannot), treat
Phase 4 as answered, and apply step 6 below. Without a `baseline_commit`, ask at Phase 4 as usual.

`/slashforge-refactor` and `/slashforge-test` are not covered: neither is allowed to change behaviour.

## Found late

A lean, trivial or fix run can turn out to be risky once the files are open. Do not verify or push it.

1. Say what you found.
2. Commit any code already written as a WIP commit on the branch.
3. Keep the original `baseline_commit`, so the re-check, the tests and `abort` still cover that code.
4. Rewrite the checkpoint: `command: /slashforge-code`, `current_phase: 0`, no plan or design approval,
   same branch and baseline. A resume then starts the full flow at Phase 1.
5. Go back to Phase 1 on the full path. Phase 4 is already answered: stay on the branch.
6. If a bug patch is already in place, run the regression test with the production files restored from
   `baseline_commit`, watch it fail against `baseline_commit`, then put the patch back.

For `/slashforge-fix`, do steps 1 to 4, then stop and hand over as above.
