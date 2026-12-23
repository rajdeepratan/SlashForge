# Command self-start: Plan

Requirement R2 of `adlc-gap-closure`, issue #105.

## Changes
- `disable-model-invocation: true` on the `fix`, `refactor` and `review-pr` command templates (`release` has it).
- `code`, `investigate`, `test`, `setup` and `resume` stay open: they stop at their own gates or change nothing outside.
- This repo's `CLAUDE.md`, the CLI docs page and the CHANGELOG say so.

## Test strategy
A test asserts the line is on those four commands and on no other command or discipline skill. Pinned render regenerated.
