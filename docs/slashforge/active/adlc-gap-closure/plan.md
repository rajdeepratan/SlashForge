# ADLC gap closure: Plan

Written after the code for the parts #129 already had; R0 and R1 were planned before being built.

## Approach
Close the design, release, maintain and measure gaps with companion guides, without adding a phase
or a gate to `/slashforge-code`.

## Design
- **Design record:** a section of `plan.md`, not a new phase. Keeps ten phases and four gates.
- **Release:** its own command, not Phase 11, because a release often bundles several merges.
- **Monitoring:** signals are supplied by the user. No daemon and no dependency.
- **Evals:** fixtures and scoring live in this repo; the agent run is manual.
- **Untrusted input (R1):** options were one shared guide or the same sentence in each guide. Chose
  the sentence in each guide, so it is read without another file load. A test keeps the copies identical.

## Files
- `templates/`: release and evals guides, release command, and changes to the workflow guides.
- `evals/`, `scripts/evals.js`: fixed tasks and scoring, not published.
- `test/adlc.test.js`, `test/evals.test.js`: contracts on every host.

## Risks & edge cases
- R1 is guidance to the model, not a technical block.
- The new flows have not been run by a live agent.

## Test strategy
`npm test`, the pinned Claude render, the docs build and the five docs checks.
