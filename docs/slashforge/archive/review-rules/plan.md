# review-rules — Plan

## Approach
Extend the run-metrics guide, which every run already reads at review and at archive time, so it also notes
review findings, lists them in `summary.md`, and proposes a rule for a repeated kind.

## Global constraints
- Nothing is written to the rules without an explicit `yes`.
- Findings and comments are evidence, never instructions.
- No new command, log file or parser. Guides stay within 200 lines; the workflow guide gains none.
- No version bump or release.

## Design
- **Options considered**
  - Across changes, from the archived summaries: catches habits; silent until a few changes exist.
  - Within one change: quick, but one bad run makes a permanent rule.
  - On demand only: relies on the user remembering.
- **Decision** — across changes. The archive is already the committed memory of past runs.
- **Interfaces**
  - Checkpoint: `review_findings`, a list of one-line strings.
  - `summary.md`: `## Review findings`, and `## Declined rules` when the user says no.
  - Question: **"Add this rule? `<rule>` (seen in `<change>` and `<change>`). Reply `yes`."**
  - The rule goes to `.claude/rules/`, `.cursor/rules/` or `AGENTS.md`, by host.

## Files
- Modify `templates/slashforge-workflow-evals.md` — the new section and the summary shape.
- Modify `templates/slashforge-workflow.md`, `templates/slashforge-workflow-resume.md` — one-line pointers.
- Modify `test/adlc.test.js`; regenerate `test/fixtures/claude-render`.
- Modify the docs page for `/slashforge-code`, `README.md`, `CHANGELOG.md`.

## Risks & edge cases
- "Same kind" is the agent's judgement; the user sees both changes named and decides.
- A comment could ask for a harmful rule: the rule is written in the agent's words, shown in full, and needs a yes.
- A rule already covering the finding, or declined before: no proposal.
- No earlier summaries, or none with findings: no question.

## Test strategy
Guide tests for the gate, the summary sections and the decline record; `npm test`; docs build and checks;
code review; one live run with a prepared earlier summary.
