---
title: /slashforge-setup
description: One-time repo setup — generates the entry file plus tailored rules, skills, agents, commands, and hooks, in your agent's own layout.
---

```
/slashforge-setup
```

One-time setup for a repository. Explores the codebase, asks clarifying
questions, then generates a configuration tailored to what it found, in the layout
of the agent you run it in.

Handles both fresh repos and partial setups — if a setup already exists, it
fills gaps rather than overwriting.

:::note
This command runs on all three hosts and writes each one's native layout —
`.cursor/rules/*.mdc` and `.cursor/agents/` on Cursor, nested `AGENTS.md` and
`.codex/agents/*.toml` on Codex. It never writes `CLAUDE.md` or `.claude/` in
Cursor or Codex. See
[What setup writes on each host](/slashforge/reference/cli#what-setup-writes-on-each-host).

On Cursor and Codex it first works out which host it is running in, then reads
that host's own setup guide.
:::

## What it creates

Six kinds of file, in your agent's own layout — shown here for the agent picked in
the header. See the CLI reference for
[all three side by side](/slashforge/reference/cli#what-setup-writes-on-each-host).

:::agent[claude]
| Output | Purpose | Where |
| --- | --- | --- |
| Entry file | Root instructions — architecture, conventions, intent routing | `CLAUDE.md` |
| Rules | Conventions the agent must follow | `.claude/rules/` |
| Skills | Repo-specific procedures | `.claude/skills/` |
| Agents | Specialist agents, plus shared `git` and `code-reviewer` | `.claude/agents/` |
| Commands | Repo-specific commands | `.claude/commands/` |
| Hooks | Automated behaviours | `.claude/settings.json` |
:::

:::agent[cursor]
| Output | Purpose | Where |
| --- | --- | --- |
| Entry file | Root instructions — architecture, conventions, intent routing | `AGENTS.md` |
| Rules | Conventions the agent must follow | `.cursor/rules/*.mdc` |
| Skills | Repo-specific procedures | `.cursor/skills/` |
| Agents | Specialist agents, plus shared `git` and `code-reviewer` | `.cursor/agents/` |
| Commands | Repo-specific commands | `.cursor/commands/` |
| Hooks | Automated behaviours | `.cursor/hooks.json` |
:::

:::agent[codex]
| Output | Purpose | Where |
| --- | --- | --- |
| Entry file | Root instructions — architecture, conventions, intent routing | `AGENTS.md` |
| Rules | Conventions the agent must follow | nested `AGENTS.md` |
| Skills | Repo-specific procedures | `.agents/skills/` |
| Agents | Specialist agents, plus shared `git` and `code-reviewer` | `.codex/agents/*.toml` |
| Commands | Repo-specific commands | none — a skill instead |
| Hooks | Automated behaviours | `.codex/hooks.json` |
:::

## Branching

The git rule records the strategy your repo already uses. With no clear one, setup
writes **GitHub Flow**: `main` is always releasable, each change is a short-lived
branch off it merged through a pull request, and releases are tags on `main`.
You can change it.

## The spec home

Setup also scaffolds the **spec home** — the Markdown source of truth the
development workflow reads and writes:

```
docs/slashforge/
├─ constitution.md      # the project's non-negotiables
├─ architecture.md      # tech stack, commands, patterns
├─ status.md            # what's being built now, and recently shipped
├─ active/              # in-flight changes, one folder each
│  └─ <change>/
│     ├─ requirements.md   # WHAT & WHY
│     ├─ plan.md           # HOW
│     ├─ tasks.md          # the checklist
│     ├─ proof.md          # what proved each success criterion
│     └─ investigation.md  # from /slashforge-investigate
├─ archive/             # completed changes, moved here on merge, plus summary.md
└─ reviews/             # from /slashforge-review-pr
```

`architecture.md` also holds a section the workflow maintains, **`## Design decisions`**,
filled from each merged change's plan. Running setup again corrects stale facts and keeps what you added.

The generated rules reference `constitution.md` rather than restate it, so the
non-negotiables have a single home. See
[`/slashforge-code`](/slashforge/commands/slashforge-code) for how the lifecycle
fills `active/` and moves each change to `archive/` on merge.

For everything that appears in your repo, including what builds up as you work, see
[Folder structure](/slashforge/guides/folder-structure).

## The gate hook

Setup asks whether to add the SlashForge gate. It is off unless you say yes. With
it, a script in the repo checks each shell command before it runs:

| Guarded | Matched as |
| --- | --- |
| Push | `git push` |
| PR creation | `gh pr create` |
| Review posting | `gh pr review`, `gh pr comment`, a write through `gh api` to a pull request |
| GitHub release | `gh release create`, a write through `gh api` to releases |

On Claude Code you get a yes/no prompt. In a live test on Claude Code 2.1.357 the
prompt still appeared with an always-allow rule for `git push`, in auto mode, in
bypass mode and for a push by a subagent, and an unattended `-p` run was blocked. On Cursor and Codex the
command is **blocked** and you run it yourself. The script is copied into the
repo and committed, so your team gets it too; it applies from the next session. On Codex the gate is not active until each person trusts the repo and approves the hook in `/hooks`.

**What it does not catch.** It reads the command's text, so it stops a skipped
step, not a disguise: a push inside a script or an alias gets through, as does
one made by another tool such as a connector. Merging is not guarded. A hook that
times out may not block, and it can be removed from the hook config by anyone who
can edit the repo.

## The security scan

Setup ends by running [`/slashforge-security`](/slashforge/commands/slashforge-security) on the repo,
including the files it has just written. Its questions come with setup's other questions: it states the
file count, lets you skip the scan for now, and asks before adding `.slashforge/` to `.gitignore`.

Running setup again scans only what changed or was never covered, and asks which when both exist. It
changes no code, and if the scan fails, setup still succeeds.

## Safe re-runs

Every generated file carries a `generated_by` marker — YAML frontmatter for
markdown files, an HTML comment for `CLAUDE.md` and `AGENTS.md`, and a pair of
TOML keys for Codex's `.codex/agents/*.toml`. On re-run the marker decides
what happens:

| Marker state | Behaviour |
| --- | --- |
| Present, version current | Safe to refresh |
| Present, version older | Stale — proposes a refresh, asks before overwriting |
| Missing or edited | Treated as yours — gaps filled, never overwritten |

Remove or edit the marker on any file you want left alone permanently.

## Monorepos

In a monorepo it creates a root entry file (`CLAUDE.md` or `AGENTS.md`) with
shared rules and global agents, then a separate one per app with app-specific
rules, skills, and specialist agents.

## Graphify

During exploration, `/slashforge-setup` checks language fit for
[Graphify](/slashforge/guides/graphify). If at least 70% of
non-trivial source files are in a supported language, it offers to install and
index. On YAML, shell, or config-only repos it skips silently.

This is a **setup-time offer, not a per-command check**. It always shows you the
exact commands before asking — nothing is installed without your say-so.

If you accept, it also synthesises `graphify-out/SUMMARY.html`, a
browser-readable interpretation of the machine-formatted graph report.

## What it costs

**~50–120k tokens — once per repo.** Unlike the other commands, this is not a
per-run cost. You pay it when you adopt SlashForge in a codebase and then not
again unless you re-run it.

It carries **the largest fixed instruction load of any command: ~20k tokens**,
before it has read a single line of your code. That is the command plus thirteen
guide files, and it is the price of the output being tailored rather than
templated — the guides are what let it write rules that match your conventions
instead of generic ones.

The rest divides in two, and the second half is the expensive direction:

| | |
| --- | --- |
| Exploration | Reading your repo — structure, conventions, existing config. Scales with repo size. |
| Generation | Writing the entry file, rules, skills, agents, commands and hooks. **Output tokens**, a dozen or more files. |

The [security scan](#the-security-scan) comes on top and grows with the size of the codebase. It has not
been measured. Skip it for now to leave it out.

Accepting the [Graphify](#graphify) offer adds roughly **5–15k** for
synthesising `SUMMARY.html`.

A small, conventional repo lands near 50k. A large polyglot one with several
distinct subsystems — more to read, and more rules worth writing — approaches
the top.

## What it does not do

It does not write application code, create branches, or open PRs. It only
produces configuration. Use [`/slashforge-code`](/slashforge/commands/slashforge-code)
for development work.
