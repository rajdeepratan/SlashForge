# enforced-gates — Proof

Live rows: Claude Code 2.1.357, a practice project whose remote is a local folder, seen in the user's screenshots.
A declined branch counts as not pushed when the remote does not have it.

| Criterion | Proof | Result | PR |
|---|---|---|---|
| Asks or denies for every guarded command per host, ignores others | `npm test`: `test/gate.test.js` passed | proven | |
| Blocks on unreadable input or its own error | `npm test`: "unreadable input or an unknown host blocks" passed | proven | |
| Live run prompts in auto mode and a declined push does not run | Prompt shown in auto mode; the branch is not on the remote | proven | |
| Bypass mode and `-p` tried live and documented | Bypass mode prompted; `-p` was blocked. Stated in the setup docs page and the gate guide | proven | |
| Also tried live | Prompted with `Bash(git push:*)` allowed and for a subagent's push | proven | |
| Setup offers it and leaves hooks untouched when declined | `templates/slashforge-gate.md` "Offer it"; no live setup run | read | |
| Docs site, README and CHANGELOG describe it and its limits | `slashforge-setup.md` "The gate hook", `README.md`, `CHANGELOG.md` under Unreleased | read | |

Not run live: Cursor and Codex.
