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
- The file is committed: never copy a secret, token or personal data from command output into it.

## Which runs

| Run | Rows |
|---|---|
| Full path | every success criterion in `requirements.md` |
| `/slashforge-fix` | one, for the regression test: the command, failing before the patch and passing after |

Lean and trivial runs write none: they have no success criteria.

## Phase 6 — fill in

Write a row for every criterion while verifying. A criterion that **fails** is a failure, handled by the
retry loop. A criterion that **cannot be checked** here is `not proven` and does not enter the retry loop,
because no patch would change it.

## Phase 8 — settle, then push

1. If any row is `not proven`, list those rows with the Phase 8 question and ask, for each: will the user
   check it, or accept it unchecked? This is part of that gate, not a new one.
2. Record the answer as `checked by you` or `accepted unchecked`. A check that the user reports as failed
   goes back to Phase 5.
3. No push while a row is `not proven`. Silence is not acceptance.
4. Commit `proof.md` and put its table in the PR description.

## After the PR

- **Phase 9:** if code changes after review feedback, verify again and update the rows. A row checked by
  the user, or accepted, goes back to `not proven` when the code it covers changed.
- **Phase 10:** fill in the PR column (`#<n>`, or `none` when merged without a PR), then archive.
