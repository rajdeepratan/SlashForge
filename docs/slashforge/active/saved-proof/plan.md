# Plan: save the proof for every success criterion (R3)

Branch: `feat/saved-proof` from `main`. No version bump, no release.

## Design
- **Options:** a section in `summary.md` (written only after merge, too late for the PR); extra columns in `requirements.md` (mixes what we want with what happened); a separate `proof.md`.
- **Decision:** `proof.md`, written at verify, copied into the PR description, archived with the change. Rules live in one new guide, `slashforge-workflow-proof.md`, since the main guide is full.
- **A row:** criterion, proof, result (proven, read, checked by you, accepted unchecked, not proven), PR number.
- **Flow:** failed criteria still retry; uncheckable ones are `not proven` and you're asked before the push.

## Steps
1. Write failing tests in `test/adlc.test.js`: every host installs the guide, and each phase points to it.
2. Add the guide and list it in `bin/install.js`.
3. Verify guide: fill in the rows; an uncheckable criterion skips the retry loop.
4. Main guide: before the push, ask about `not proven` rows and put the table in the PR; re-check after review feedback; add the PR number when archiving. Stay within 200 lines.
5. Fix guide: one row, for the regression test.
6. Spec home and resume guide: describe `proof.md`, and keep it on a resumed run.
7. Regenerate the pinned Claude render.
8. Update the command pages, "How it works", "Folder structure", README and CHANGELOG.

## Checks
- `npm test`, docs build and the five docs checks.
- Review by the `code-reviewer` agent and a security pass.
- Live test: a full run with one criterion that can't be checked, on a test install.

## Then
I ask before pushing: which branch the PR targets and who reviews it.
