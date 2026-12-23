---
name: SlashForge Workflow — Saved Proof
description: proof.md records what proved every success criterion, with its result and PR. Written at Phase 6, settled before the push at Phase 8, archived at Phase 10. Used by /slashforge-code and /slashforge-fix.
---

# Saved Proof

`docs/slashforge/active/<change-slug>/proof.md` says what proved each success criterion, so a criterion
nobody could check never looks the same as one a test proved. It is committed and archived with the change.

## The file

```markdown
# <change-slug> — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| A used reset link fails | `npm test`: "used link is rejected", passed | proven | |
| The README describes the flow | `README.md:40` | read | |
| The email renders in Gmail | no mail client here | not proven | |
```

## Results

| Result | When | The proof column holds |
|---|---|---|
| proven | a command ran and showed it | the command and its outcome |
| read | reading a file settles it, such as docs wording | the file and line |
| checked by you | you could not check it and the user did | what the user reported |
| accepted unchecked | you could not check it and the user accepted that | why it could not be checked |
| not proven | you could not check it and have not asked yet | why it could not be checked |

- Reading code does not prove behaviour. If a command could show it, run the command.
- Never claim a result you did not see in this run.
- The file is committed: never copy into it, from command output or from what the user reports, a secret, token or personal data.

## Which runs

| Run | Rows |
|---|---|
| Full path | every success criterion in `requirements.md` |
| `/slashforge-fix` | one, for the regression test: the command, failing before the patch and passing after |

Lean and trivial runs write none: they have no success criteria. Neither does `/slashforge-refactor`.
After a Phase 6 `abort`, delete an uncommitted `proof.md`: the work it describes is gone.

## Phase 6 — fill in

Write a row for every criterion while verifying. A criterion that **fails** is a failure, handled by the
retry loop. A criterion that **cannot be checked** here is `not proven` and does not enter the retry loop,
because no patch would change it.

## Before every push

This covers Phase 8 and every later push, such as after review feedback.

1. If code changed since a row was proven, verify again. A row checked by the user, or accepted,
   goes back to `not proven` when the code it covers changed. The same applies after a failed check sends the run
   back to Phase 5.
2. If any row is `not proven`, list those rows and ask, for each: will the user check it, or accept it
   unchecked? At Phase 8 this is part of that question, asked before the push, not a new gate.
3. Record the answer as `checked by you` or `accepted unchecked`. A check that the user reports as failed
   goes back to Phase 5.
4. No push while a row is `not proven`. Silence is not acceptance.
5. Commit `proof.md`, and put its table in the PR description (update it on a later push).

## Phase 10 — add the PR number

Once the base branch is checked out, fill in the PR column (`#<n>`), `git add` the file, then move the
folder to `archive/` and commit both together.
