# non-npm-audit — Proof

| Criterion | Proof | Result | PR |
|---|---|---|---|
| The guide lists the covered files and commands and sends every other to "not scanned" | `npm test`: 'every changed dependency file gets a result or "not scanned"' passed | proven | #145 |
| A `pnpm-lock.yaml` change triggers the JavaScript audit | Same test; `pnpm-lock.yaml` row in `slashforge-workflow-security.md`. No live pnpm run through the guide | proven | #145 |
| Never install a tool; a failed run is not a pass | Same test | proven | #145 |
| "Not scanned" and accepted findings reach the PR body and the PR review | Same test for the PR body; `slashforge-workflow-review-pr.md` summary and Checks. No live PR | read | #145 |
| A live run with `pip-audit` absent reports "not scanned" | Claude Code, practice project: `Dependencies: not scanned (requirements.txt: pip-audit is not installed)`, nothing installed, seen in the user's screenshot | proven | #145 |
| The docs site, README and CHANGELOG describe it | `slashforge-code.md` "Dependency audit", `README.md`, `CHANGELOG.md` under Unreleased | read | #145 |

Not run: `yarn`, `pip-audit`, `cargo audit`, `govulncheck` and `bundle-audit`; their commands come from their docs.
