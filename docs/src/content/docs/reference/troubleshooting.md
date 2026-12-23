---
title: Troubleshooting
description: The handful of things that actually go wrong, and what to do about each.
---

New here? Start with [Installation](/slashforge/guides/installation) and the
first-run walkthrough — this page is the handful of things that go wrong after that.

## The commands do not appear

By far the most common one. You type `/` (`$` in Codex) and see nothing named `slashforge`.

::::agent[claude]
### In Claude Code

:::steps
1. Run `npx slashforge status` — it reports what is installed and where.
2. **Restart Claude Code.** Command files are read at startup.
3. **Check the name.** Every version before 5.0 used a different spelling; since 5.0 it is `/slashforge-code`, with a `-`, on every agent. See [Migrating](/slashforge/reference/migrating).
4. If `status` shows nothing installed, re-run `npx slashforge` and watch for a permissions error on `~/.claude/`.
:::
::::

::::agent[cursor,codex]
### In Cursor or Codex

:::steps
1. **Check the install reached `~/.agents/`.** Run `npx slashforge status`: it reports Claude Code and Cursor + Codex separately, and says if either is missing. Re-running `npx slashforge` fills the gap.
2. **Older releases installed Claude Code only.** If you set up before Cursor and Codex support arrived, run `npx slashforge` again.
3. **In Codex, use `$`.** The skills are invoked as `$slashforge-code` rather than with a slash.
4. **Restart Cursor, or start a new Codex session.** Skills are discovered at session start.
5. Confirm the files are on disk: `ls ~/.agents/skills/`. You should see a `slashforge-code` directory containing `SKILL.md`.
:::

:::note
`/slashforge-setup` runs here too — `$slashforge-setup` in Codex. It scaffolds
your host's own layout: `.cursor/rules/*.mdc` and `.cursor/agents/` on Cursor,
nested `AGENTS.md` and `.codex/agents/*.toml` on Codex. It never writes `.claude/`.

If setup writes the wrong host's files, it guessed the host wrong: tell it
"you are in Cursor" (or Codex) and run it again.
:::
::::

::::agent[codex]
## Codex does not list a slashforge skill

The files are on disk, but `$slashforge-code` is missing from Codex's skill list, or
shows with a cut-down description.

Codex caps the skill list it starts each session with at roughly 2% of the model's
context, or 8,000 characters when it cannot tell. Past that it shortens descriptions
first, then leaves skills out and shows a warning. SlashForge adds 18 skills — about
4,300 characters of names and descriptions, plus each skill's file path — so on a machine
with many other skills installed one of them can fall off the list.

:::steps
1. **Type it by name anyway.** The cap only limits the list Codex starts each session
   with, so `$slashforge-code` typed in full may still run. If it doesn't, step 2 fixes it.
2. **Remove skills you no longer use** from `~/.agents/skills/` and the repo's
   `.agents/skills/` to bring the list back under the cap.
:::
::::

## It installed an old version

`npx slashforge` printed a version older than the one on npm, and commands you
expected are missing.

`npx` prefers an executable already on your `PATH`. If `npm install -g
slashforge` was ever run, `npx slashforge` runs that copy and never contacts the
registry, so it keeps installing the old release while reporting success.

```bash
which slashforge          # a path here is the problem
npm uninstall -g slashforge
npx slashforge            # now resolves the current release
```

Keep the global install instead if you prefer — `npm install -g
slashforge@latest` updates it in place. Either way `npx slashforge status` will
tell you whether the copy you just ran is current.

## It asked you to type the command

That is intended. On Claude Code the agent cannot start `/slashforge-fix`, `-refactor`, `-review-pr`
or `-release` by itself, and on Cursor and Codex it cannot start any of the nine. Type the command.

## Release says there is no deploy command

`/slashforge-release` runs only the commands recorded under `## Release` in
`docs/slashforge/architecture.md`. Run `/slashforge-setup` again or add the section yourself; see
[`/slashforge-release`](/slashforge/commands/slashforge-release#where-the-commands-come-from).

## A phase is being skipped

Usually one of two things, and both are working as designed.

- **`/slashforge-code` classified the task as trivial.** Phase 1 auto-detects
  small changes and skips brainstorming. Say `full flow` to override. See
  [Skills](/slashforge/guides/skills) for what runs at each phase.
- **The opposite: `-quick` ran the full flow.** A risky change (permissions,
  payments, secrets, migrations, CI, release and so on) has no lean path. See
  [risky changes](/slashforge/commands/slashforge-code#risky-changes).
- **`-quick` is doing what it says.** Lean mode skips brainstorming and swaps
  the agent code review for an inline checklist. Every user gate and all
  verification stay.

:::note
A skipped skill is always announced. If a phase vanished with no message, that is
a bug worth reporting.
:::

## Setup will not overwrite a file

That is the `generated_by` marker working. A file whose marker is missing or has
been edited is treated as yours, and will only ever have gaps filled — never be
overwritten.

Delete the file if you genuinely want it regenerated from scratch.

## Graphify is not being offered

`/slashforge-setup` only offers it when **at least 70% of non-trivial source
files** are in a supported language. On YAML, shell, or config-only repos it
skips silently. That is intended, not a failure — see
[Graphify](/slashforge/guides/graphify) for the supported languages.

## Verification fails but the code looks right

Phase 6 runs your repo's own lint, test, and build commands. If they pass
locally but fail in the run, the usual cause is a command that depends on
environment variables or services that the agent's shell does not have. Fix the
command, not the workflow — Phase 6 failing is the feature doing its job.

## Still stuck

For questions and ideas, [start a discussion](https://github.com/rajdeepratan/SlashForge/discussions).
For bugs:

[Open an issue](https://github.com/rajdeepratan/SlashForge/issues/new/choose)
and **include the output of `npx slashforge status`**. It is the single most
useful thing you can attach.

For anything that does not belong in a public issue, email
[slashforge@rajdeepratan.com](mailto:slashforge@rajdeepratan.com).
