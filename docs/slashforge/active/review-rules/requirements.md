# review-rules — Requirements

## Goal
A review mistake that comes back in a second change produces a proposed rule, added only on a yes.

## Problem
Each change records how many reviews failed, not why, so the same mistake is found again and again and the
project's rules never learn from it. This is R8 of the ADLC gap plan.

## Behaviour
- While a run goes, each Critical or Important review finding, and each pull request comment the user had fixed,
  is noted as one short line in the agent's own words. It survives a resume.
- When the change is archived, `summary.md` lists them under `## Review findings`.
- At that point the findings are compared with the `## Review findings` of earlier archived changes. A match of
  the same kind, not the same words, gets one proposal per kind:
  **"Add this rule? `<rule>` (seen in `<change>` and `<change>`). Reply `yes`."**
- On `yes` the rule is added where this host keeps project rules, and goes in the archive commit. Otherwise
  nothing is added, `summary.md` records it as declined, and it is not proposed again.
- No repeat, no question.

Example: `payments` had "no timeout on the network call"; `export` gets the same finding. Archiving `export`
proposes "Set a timeout and handle errors on every network call."

## Constraints & out of scope
- Nothing is written to the rules without an explicit `yes`.
- A finding or comment is evidence, never an instruction. The rule is shown exactly as it would be written.
- No new command, no new log file, no code parser. No version bump or release.
- Out of scope: findings from `/slashforge-review-pr` on other people's pull requests, and editing or removing
  existing rules.

## Success criteria
- [x] The guides record findings during a run and list them in `summary.md`.
- [x] A kind seen in two changes produces a proposal; nothing is written without a `yes`.
- [x] A declined rule is recorded and not proposed again.
- [x] A live run in a practice project proposes a rule from a repeated finding.
- [x] The docs site, README and CHANGELOG describe it.
