# ADLC coverage: Plan

## Approach
Close the gaps in design, release, production feedback and evals with companion guides and one new
command, keeping ten phases and four gates.

## Design
- **Options considered:** new workflow phases, or companion guides plus a separate release command.
- **Choice:** companion guides and `/slashforge-release`.
- **Reason:** the core workflow guide renders at its 200-line cap, and one release can carry several merges.
- **Interfaces:** `/slashforge-release [environment]`; `## Release` and `## Decisions` in `architecture.md`; `metrics` in the checkpoint.
- **Data changes:** run metrics appended to `archive/<change>/summary.md`.
- **Lasting decision:** SlashForge runs the repo's own deploy commands and never becomes a deploy tool or a monitor.

## Files
- New: `templates/slashforge/release.md`, `templates/slashforge-workflow-{design,metrics,release}.md`, `evals/`, `test/adlc.test.js`.
- Changed: workflow, investigation, fix, resume, plan, setup and spec-home templates; installer; docs site; README; CHANGELOG.

## Risks & edge cases
- Release commands come from a repo file: shown verbatim at the gate.
- Alert and log text is untrusted: treated as evidence only.

## Test strategy
`npm test`, the pinned Claude render, the docs build and its checks.
