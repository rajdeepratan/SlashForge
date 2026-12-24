# release-version — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| Release creates the version and tag behind two yeses and runs no deploy command | `npm test`: the release tests in `test/adlc.test.js` passed | proven | #141 |
| Setup never asks for deploy commands and investigate reads no release record | `npm test`: "setup asks for no deploy commands and investigate reads no release record" passed | proven | #141 |
| A live run releases a version in a practice project | Live Claude Code run; `git tag` in the project and its remote shows `v1.1.0` on the release commit, and no tag after a `no`. The pull request route was not run | proven | #141 |
| The docs site, README and CHANGELOG describe it | `docs/src/content/docs/commands/slashforge-release.md`, `README.md:55`, `CHANGELOG.md` under Unreleased | read | #141 |
