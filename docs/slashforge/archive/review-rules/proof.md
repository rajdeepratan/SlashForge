# review-rules — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| The guides record findings during a run and list them in `summary.md` | `npm test`: the learned-rules tests in `test/adlc.test.js` passed; in the live run `summary.md` listed the finding. Capture during a real review was not run live | proven | |
| A kind seen in two changes proposes a rule; nothing is written without a `yes` | Live run: asked, naming `payments` and `export`, with nothing changed; on `yes` one commit added the rule | proven | |
| A declined rule is recorded and not proposed again | `npm test` checks the guide's wording; no live decline | read | |
| A live run proposes a rule from a repeated finding | Practice project: `.claude/rules/external-calls.md` added with the archive move | proven | |
| The docs site, README and CHANGELOG describe it | `slashforge-code.md` "Rules learned from reviews", `README.md`, `CHANGELOG.md` under Unreleased | read | |
| Added during this change: setup writes all three spec files in the described shape | Live run in an empty practice project: `constitution.md`, `architecture.md`, `status.md` checked | proven | |
| Added during this change: a setup re-run keeps what the user added | Live re-run: a note in each of the three files survived and the stale fact in `architecture.md` was updated | proven | |

Not run live: Cursor and Codex, and a full `/slashforge-code` run that records findings as it goes.
In the unattended setup runs, Claude Code blocked writes to `.claude/`, so that part of setup was not checked.
