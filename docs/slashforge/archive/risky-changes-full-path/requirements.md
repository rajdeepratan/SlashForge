# Risky changes take the full path: Requirements

## Goal
A change in a risky area always goes through the full `/slashforge-code` flow, whichever way it was started.

## Problem
`/slashforge-code` decides what is trivial from size and wording. A one-line change to who can delete
users qualifies, so it skips brainstorming and the design approval. `-quick` skips them on request, and
also swaps the agent review for a self-review. `/slashforge-fix` writes a short plan with no design.
This is R5 in `archive/adlc-gap-closure/requirements.md`.

## Behaviour

**Risky areas:** authentication, permissions, payments, personal data, secrets, database migrations,
CI, and release or deploy files.

- A change is judged by what it does or touches, not only by file names or the words typed.
- If unsure, it is risky.
- A change only to comments or documentation in these areas is not risky.

| Started with | On a risky change |
|---|---|
| `/slashforge-code` | Never trivial: runs the full path |
| `/slashforge-code -quick`, or a `quick` or `trivial` reply | Says why, then runs the full path |
| `/slashforge-fix` | Says why, stops, and asks the user to type `/slashforge-code <issue-slug>` |

- The handover from `/slashforge-fix` carries the investigation over, and the fix still needs a
  regression test.
- The check runs at intake, and again before verification against the files changed.
- Risk found late sends the run back to planning on the full path. Code already written stays on the branch.
- Claude names the area it detected, so the user knows why the path changed.

## Constraints & out of scope
- One new guide, `slashforge-workflow-risk.md`, holds the rule; the other guides point to it. The main
  workflow guide has no spare lines.
- Claude Code, Cursor and Codex all get the rule.
- No override. A user cannot choose lean mode for a risky change.
- Out of scope: `/slashforge-refactor`, which already has to prove behaviour did not change.
- Out of scope: blocking with hooks (R4). This rule is an instruction the agent follows.
- No version bump or release.

## Success criteria
- [x] All three hosts install the risk guide, checked by a test.
- [x] `/slashforge-code`, `-quick` and `/slashforge-fix` each point to it, checked by a test.
- [x] A live one-line auth change under `/slashforge-code -quick` says why and takes the full path.
- [x] The docs site, README and CHANGELOG describe the rule.

Live test (2026-12-23, Claude Code): `-quick let support staff delete users too` dropped lean mode, named the
permissions change and started the brainstorm. Cursor and Codex were not tried live, and nor was the
`/slashforge-fix` handover.
