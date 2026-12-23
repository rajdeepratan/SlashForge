# saved-proof — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| All three hosts install the proof guide, checked by a test | `npm test`: "the proof guide ships on every host" passed (323 of 323); a `--dry-run` install for claude, cursor and codex each lists the guide | proven | #139 |
| Verification, the PR step, the fix flow and the archive step each point to it, checked by a test | `npm test`: the pointer tests in `test/adlc.test.js` passed | proven | #139 |
| A live full-path run writes `proof.md`, asks about a criterion it cannot check, and archives it with the PR number | Seen in a live Claude Code run: the file was written, the push was held, then committed and pushed after the user reported the check. Adding the PR number after a merge was not run: the practice project has no GitHub PR | accepted unchecked | #139 |
| The docs site, README and CHANGELOG describe it | `docs/src/content/docs/commands/slashforge-code.md:100`, `README.md:406`, `CHANGELOG.md:16` | read | #139 |
