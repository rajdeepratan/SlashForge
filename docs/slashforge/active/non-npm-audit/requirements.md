# non-npm-audit — Requirements

## Goal
Every changed dependency file gets an audit result, or the review says it was not scanned.

## Problem
The dependency scan runs only for `package.json`, `package-lock.json` and `yarn.lock`. A change to
`requirements.txt`, `Cargo.toml` or `pnpm-lock.yaml` is checked by nothing, and the review does not say so,
so a pass reads as if it was checked. This is R6 of the ADLC gap plan.

## Behaviour
For each changed dependency file, in `/slashforge-code`, `/slashforge-fix` and `/slashforge-review-pr`, the
result is one of:

| Result | When |
|---|---|
| Passed | The audit ran and found nothing blocking |
| Blocked | A High or Critical vulnerability, or one with no severity given |
| Not scanned, with the reason | No audit tool installed, the tool failed, or a file type we do not cover |

- Covered: JavaScript (npm, Yarn, pnpm), Python (`pip-audit`), Rust (`cargo audit`), Go (`govulncheck`),
  Ruby (`bundle audit`). Any other dependency file is "not scanned".
- A vulnerability with no severity blocks. The user can accept it by name, and the PR records that.
- "Not scanned" does not block. It is stated in the review result, the PR body and, for a PR review, the
  review text and the chat summary.

Example, a Python change to `requirements.txt` with no `pip-audit` installed:
`Dependencies: not scanned (requirements.txt: pip-audit is not installed)`. Today nothing is said.

## Constraints & out of scope
- Never install an audit tool. Name the missing one.
- Reviewing someone else's PR must not build or run that project's code. A command that would is not run,
  and the file is "not scanned".
- No new parsers and no runtime dependencies. The guide reads each tool's output.
- A failed run (no network, bad output) is never a pass.
- Out of scope: licence checks, container images, fixing the vulnerability, more ecosystems.
- No version bump or release.

## Success criteria
- [ ] The security guide lists the covered files and commands, and sends every other dependency file to "not scanned".
- [ ] A `pnpm-lock.yaml` change triggers the JavaScript audit.
- [ ] The guide says never to install a tool, and that a failed run is not a pass.
- [ ] "Not scanned" and accepted findings reach the PR body and the PR review.
- [ ] A live run that changes `requirements.txt` with `pip-audit` absent reports "not scanned".
- [ ] The docs site, README and CHANGELOG describe it.
