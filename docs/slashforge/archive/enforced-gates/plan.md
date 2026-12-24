# Enforced gates: Plan

## Design
- One script, `slashforge-gate.cjs` (Node built-ins only), for all three hosts: ask, deny or nothing.
- Setup copies it into the repo (such as `.claude/hooks/`) and commits it; a path into one person's
  install would be missing for teammates, and the command would run unguarded.
- Deploy matching was removed with the deploy command.
- Cursor denies rather than asks: its docs link leads to a page that lists `ask` but does not say it holds
  in every mode.

## Steps
1. Check Cursor's and Codex's hook docs.
2. Write failing tests: guarded commands, variants, look-alikes, broken input.
3. Write the script and add it to the installer.
4. Setup and the hooks guide offer it, opt-in.
5. Regenerate the pinned Claude render.
6. Docs site, README, CHANGELOG, including what it does not catch.
7. Remove the deploy matching, add `gh release create`, then review once more.

## Checks
`npm test`, docs build and checks, code review and security pass, live run on Claude Code (auto mode,
answering no, a helper agent's push, bypass mode, `-p`).
