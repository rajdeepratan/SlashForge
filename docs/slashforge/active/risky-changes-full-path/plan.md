# Plan: risky changes always run on the full path (R5)

Branch: `feat/risky-changes-full-path` from the updated `main`. No version bump, no release.

## Design
- **Options:** repeat the rule in each guide (drifts apart); match file names and keywords (misses "let support delete users"); one shared guide the agent applies by judgement.
- **Decision:** one new guide, `slashforge-workflow-risk.md`. One place to change, and `slashforge-workflow.md` is already at its line limit.
- **It defines:** the risky areas, "unsure means risky", the comment and documentation exception, and what each command does.
- **Checked twice:** at intake, and before verification against the files changed. Found late: back to planning, code stays on the branch.

## Steps
1. Write failing tests in `test/adlc.test.js`: every host installs the guide; each path points to it.
2. Add the guide and list it in `bin/install.js`.
3. `slashforge-workflow.md`: a risky change is never trivial; re-check before Phase 6. Stay within 200 lines.
4. `slashforge-workflow-quick.md`: say why, then switch to full, with no override.
5. `slashforge-workflow-fix.md` and `fix.md`: stop, and ask the user to type `/slashforge-code <issue-slug>`; a regression test stays required.
6. `code.md`: `-quick` no longer guarantees lean mode.
7. Regenerate the pinned Claude render.
8. Update the command pages, troubleshooting, folder structure, README and CHANGELOG.

## Checks
- `npm test`, docs build and the five docs checks.
- Review by the `code-reviewer` agent and a security pass.
- Live test: a one-line auth change with `-quick`, in a throwaway project using a test install.

## Then
I ask before pushing: which branch the PR targets and who reviews it.
