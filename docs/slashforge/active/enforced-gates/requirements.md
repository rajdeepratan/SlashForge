# Enforced gates: Requirements

## Goal
In a repo that opts in, nothing is pushed, posted or released without the user's own yes.

## Problem
The gates are instructions. Nothing stops a model from skipping one, or from believing text that tells it
the user already agreed.
This is R4 in `archive/adlc-gap-closure/requirements.md` and
[#85](https://github.com/rajdeepratan/SlashForge/issues/85). That requirement says "blocked without
recorded approval"; the agent would write the record itself, so the user chose that the hook asks instead.

## Behaviour

A hook checks each shell command before it runs. For a guarded command:

| Host | What happens |
|---|---|
| Claude Code | a yes/no prompt, in auto mode too |
| Cursor | the same, once confirmed against Cursor's docs; otherwise as Codex |
| Codex | blocked, with a message to run the command yourself (its hooks cannot ask) |

| Guarded | Matched as |
|---|---|
| Push | `git push` |
| PR creation | `gh pr create` |
| Review posting | `gh pr review`, `gh pr comment`, and a write through `gh api` to a pull request |
| GitHub release | `gh release create`, a write through `gh api` to releases |

- `/slashforge-setup` offers it. It is off unless the user says yes, is written to the project's hook
  config and is recorded under Automated Behaviors.
- Deploy and rollback were guarded at first. SlashForge has no deploy command any more, so that
  matching is gone.
- Every other command runs as before.
- If the hook cannot read its input or fails, the command is blocked, not let through.

## Constraints & out of scope
- No runtime dependency. No change to the ten phases or four gates, which still ask in chat.
- It matches command text, so it stops a skipped step, not a deliberate disguise (a wrapper script, an
  alias). The docs say so.
- Out of scope: merging a PR, pushes made by other tools such as connectors, a version bump or a SlashForge package release.

## Success criteria
- [x] The hook script asks or denies for every guarded command, per host, and ignores other commands, checked by tests.
- [x] It blocks on unreadable input or its own error, checked by a test.
- [x] A live Claude Code run shows the prompt in auto mode, and the push does not run when answered no.
- [x] Bypass mode and an unattended `-p` run are tried live, and the docs state what happened.
- [x] Setup offers it and leaves hooks untouched when declined.
- [x] The docs site, README and CHANGELOG describe it, including what it does not catch.
