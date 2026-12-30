---
title: Folder structure
description: What the installer adds to your machine, what setup adds to your repo, and what builds up as you work.
---

The trees below follow the agent picked in the header. A `slashforge-<name>` entry covers the ten
commands and the nine skills.

## On your machine

`npx slashforge` installs for all three agents at once. This is your agent's part. With `--project`
the same files go into the repo instead.

:::agent[claude]
```text
~/.claude/
├─ commands/
│  └─ slashforge-<name>.md            # 10 commands and 9 skills
└─ setup/slashforge/                  # guides, scripts, meta.json
~/.agents/setup/slashforge/meta.json  # what was installed
```
:::

:::agent[cursor]
```text
~/.agents/
├─ skills/
│  └─ slashforge-<name>/SKILL.md  # shared with Codex
└─ setup/slashforge/
   ├─ meta.json                   # what was installed
   └─ cursor/                     # guides and scripts
```
:::

:::agent[codex]
```text
~/.agents/
├─ skills/
│  └─ slashforge-<name>/SKILL.md  # shared with Cursor
└─ setup/slashforge/
   ├─ meta.json                   # what was installed
   └─ codex/                      # guides and scripts
```
:::

## In your repo after setup

Commit all of this. It is how the next session, and your teammates, start informed.

:::agent[claude]
```text
your-repo/
├─ CLAUDE.md           # entry file
├─ .claude/
│  ├─ rules/           # conventions to follow
│  ├─ skills/          # how to do repo-specific tasks
│  ├─ agents/          # specialist agents
│  ├─ commands/        # repo-specific commands
│  ├─ hooks/           # gate hook, if you turn it on
│  └─ settings.json    # hooks
└─ docs/slashforge/
   ├─ constitution.md  # rules that never bend
   ├─ architecture.md  # stack, commands, decisions
   └─ status.md        # in progress and done
```
:::

:::agent[cursor]
```text
your-repo/
├─ AGENTS.md           # entry file
├─ .cursor/
│  ├─ rules/*.mdc      # conventions to follow
│  ├─ skills/          # how to do repo-specific tasks
│  ├─ agents/          # specialist agents
│  ├─ commands/        # repo-specific commands
│  ├─ hooks/           # gate hook, if you turn it on
│  └─ hooks.json       # hooks
└─ docs/slashforge/
   ├─ constitution.md  # rules that never bend
   ├─ architecture.md  # stack, commands, decisions
   └─ status.md        # in progress and done
```
:::

:::agent[codex]
```text
your-repo/
├─ AGENTS.md           # entry file and nested rules
├─ .agents/skills/     # how to do repo-specific tasks
├─ .codex/
│  ├─ agents/*.toml    # specialist agents
│  ├─ hooks/           # gate hook, if you turn it on
│  └─ hooks.json       # hooks
└─ docs/slashforge/
   ├─ constitution.md  # rules that never bend
   ├─ architecture.md  # stack, commands, decisions
   └─ status.md        # in progress and done
```
:::

A monorepo also gets an entry file for each app. See
[`/slashforge-setup`](/slashforge/commands/slashforge-setup).

## As you work

```text
your-repo/
├─ docs/slashforge/              # commit
│  ├─ active/<change>/
│  │  ├─ requirements.md         # what and why (full runs)
│  │  ├─ plan.md                 # how
│  │  ├─ tasks.md                # the checklist
│  │  ├─ proof.md                # what proved it (full and fix runs)
│  │  └─ investigation.md        # from /slashforge-investigate
│  ├─ archive/<change>/          # merged, plus summary.md
│  └─ reviews/                   # from /slashforge-review-pr
├─ .slashforge/                  # gitignore: this machine only
│  ├─ run_<id>.ckpt.json         # checkpoint for /slashforge-resume
│  ├─ latest_investigation.json  # hand-off to /slashforge-fix
│  ├─ npm-audit.json             # dependency audit during review
│  └─ security/                  # scanned files and open findings
└─ graphify-out/                 # if you use Graphify
```

Add `.slashforge/` to your `.gitignore` yourself. Only the security scan offers to add it, and only after
you say yes.
