---
name: SlashForge — Gate Hook
description: The opt-in hook that asks or blocks before push, PR creation, review posting, deploy and rollback — what it guards and how /slashforge-setup wires it into a repo.
---

# The SlashForge Gate

The workflow's gates are instructions. This hook is the lock behind them: it checks each shell command
before it runs, so a skipped step, or text claiming the user agreed, cannot push or deploy on its own.

| Guarded | Matched as |
|---|---|
| Push | `git push` |
| PR creation | `gh pr create` |
| Review posting | `gh pr review`, `gh pr comment`, a write through `gh api` to a pull request |
| Deploy and rollback | the commands in the `## Release` sections of `docs/slashforge/architecture.md` |

<!--target:claude-->
The user gets a yes/no prompt, in auto mode too.
<!--/target-->
<!--target:agents-->
This host's hooks cannot reliably ask, so a guarded command is **blocked** and the user runs it themselves.
Say this before they opt in.
<!--/target-->

Deploy and rollback are matched on the **whole recorded line**, as written: put one command in backticks per
cell. A part of it run by hand is not caught, so record the deploy command by itself when that matters. It reads command text. It does not catch a push hidden in a script, an alias or another tool such as a
connector, and it does not guard merging. Say so when you offer it.

## Offer it

Ask once, in Phase 1: **"Add the SlashForge gate, so nothing is pushed, posted or deployed without your
yes?"** Off unless they say yes. On no, change no hook config.

## Wire it (on yes)

<!--target:claude-->
1. Copy `{{INSTALL_PATH}}/slashforge-gate.cjs` to `.claude/hooks/slashforge-gate.cjs` and commit it.
2. Merge into `.claude/settings.json`, keeping every existing hook:

```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash|PowerShell|Monitor", "hooks": [
  { "type": "command",
    "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/slashforge-gate.cjs\" claude || exit 2" }
] } ] } }
```
<!--/target-->
<!--target:cursor-->
1. Copy `{{INSTALL_PATH}}/slashforge-gate.cjs` to `.cursor/hooks/slashforge-gate.cjs` and commit it.
2. Merge into `.cursor/hooks.json`, keeping every existing hook:

```json
{ "version": 1, "hooks": { "beforeShellExecution": [
  { "command": "node .cursor/hooks/slashforge-gate.cjs cursor || exit 2", "failClosed": true }
] } }
```
<!--/target-->
<!--target:codex-->
1. Copy `{{INSTALL_PATH}}/slashforge-gate.cjs` to `.codex/hooks/slashforge-gate.cjs` and commit it.
2. Merge into `.codex/hooks.json`, keeping every existing hook. Tell the user the gate is **not active** until
   they trust the repo and approve this hook in `/hooks`, again after every change to it, and that each
   teammate must do the same:

```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash", "hooks": [
  { "type": "command",
    "command": "node \"$(git rev-parse --show-toplevel)/.codex/hooks/slashforge-gate.cjs\" codex || exit 2" }
] } ] } }
```
<!--/target-->

3. Keep `|| exit 2` exactly: without it a missing script or `node` lets the command run.
4. Record it under **Automated Behaviors** in the agent entry file.
5. Tell the user it applies from the next session.

On a re-run, never add the entry twice. If the repo's copy of the script differs from the installed one,
offer to replace it.
