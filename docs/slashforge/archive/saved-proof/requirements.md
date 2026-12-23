# Saved proof: Requirements

## Goal
Each archived change shows every success criterion, what proved it, the result and the PR.

## Problem
Verification checks every success criterion, then keeps no record of what proved it. A criterion nobody
could check looks the same afterwards as one a test proved.
This is R3 in `archive/adlc-gap-closure/requirements.md`.

## Behaviour

A change with success criteria gets `proof.md` in its folder, archived with its other records: one row
per criterion, with the proof, the result and, after merge, the PR number.

| Result | Meaning | What the proof column holds |
|---|---|---|
| proven | a command ran and showed it | the command and its outcome |
| read | checked by reading a file, such as docs wording | the file and line |
| checked by you | the agent could not check it and the user did | what the user reported |
| accepted unchecked | the agent could not check it and the user accepted that | why it could not be checked |

- Verification fills in the rows. A criterion that fails goes through the existing retry loop. One that
  cannot be checked does not: it is marked `not proven`.
- Before the push, the agent lists the `not proven` rows and asks about each, as part of the existing
  Phase 8 question. No push while a row is still `not proven`.
- The PR description carries the table.
- If code changes after review feedback, the checks run again and the table is updated.

| Run | Rows |
|---|---|
| Full path | every success criterion in `requirements.md` |
| `/slashforge-fix` | one, for the regression test |
| Lean and trivial | none, they have no success criteria |

## Constraints & out of scope
- One new guide, `slashforge-workflow-proof.md`, holds the rules; the other guides point to it.
- Claude Code, Cursor and Codex all get them.
- No new approval step: still ten phases and four gates.
- A row never records a secret, token or personal data taken from command output.
- Out of scope: blocking the push with a hook (R4), proof for past changes, a version bump or release.

## Success criteria
- [ ] All three hosts install the proof guide, checked by a test.
- [ ] Verification, the PR step, the fix flow and the archive step each point to it, checked by a test.
- [ ] A live full-path run writes `proof.md`, asks about a criterion it cannot check, and archives it with the PR number.
- [ ] The docs site, README and CHANGELOG describe it.
