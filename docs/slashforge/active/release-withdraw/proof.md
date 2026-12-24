# release-withdraw — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| The guide describes `withdraw`, its gate and the note, and never touches a tag | `npm test`: the release withdrawal tests in `test/adlc.test.js` passed | proven | |
| Without a `yes`, nothing changes | Live run: stopped at the confirmation, and the next run found 1.1.0 not yet marked | proven | |
| A new release's changelog entry carries the date | `npm test` checks the guide's wording; no live release after the change | read | |
| A live run records a withdrawal and leaves the tags as they were | Practice project: one commit changing only `CHANGELOG.md`, pushed; `v1.0.0` and `v1.1.0` unchanged | proven | |
| The docs site, README and CHANGELOG describe it | `slashforge-release.md` "Withdraw a release", `README.md`, `CHANGELOG.md` under Unreleased | read | |

Not run live: the pull request route, and Cursor and Codex.
