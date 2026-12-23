---
name: /slashforge-investigate
description: Research-only flow — reproduce and root-cause a bug or suspected issue. Produces a findings report. No branch, no PR, no code changes.
---

## Workflow files

Read the following in full — together they are your complete workflow guide:

- /HOME/.claude/setup/slashforge/slashforge-workflow-investigation.md
- /HOME/.claude/setup/slashforge/slashforge-workflow-agents.md

You MUST follow every phase in order. Do not skip phases. Do not combine phases.

## Read-only guarantee

This command is **read-only**. Do not edit application code. Do not create branches. Do not open
PRs. The deliverable is a findings report. Scratch files, temporary test files in a sandboxed
location, and logging are fine — but nothing PR-bound.

## Entry

The argument (if any) may be:

- A free-form symptom description
- A bug report or issue reference
- A production signal — an alert, a log excerpt or a GitHub issue — pasted or linked; or `release [environment]`, to investigate the last failed `/slashforge-release` from the logs it captured
- Nothing → ask: **"What's the symptom you want me to investigate?"**

Then begin Phase I1 — the workflow guide handles intake, the read-only investigation, and the
report.

## Phases

- **I1 — Investigation Intake:** parse input (SlashForge runs no monitor — you supply the alert, log or issue), extract expected vs. actual behaviour, ask clarifying questions until the scope is clear, and pick the kebab `<issue-slug>` for the `active/<issue-slug>/` folder
- **I2 — Investigate (read-only):** reproduce, bisect, trace, read code. Consults the code graph when Graphify is installed. **No edits to application code**
- **I3 — Report & hand-off:** write the findings report **and** the structured `.slashforge/latest_investigation.json` hand-off artifact, summarise in chat, hand off to `/slashforge-fix` (or `/slashforge-code`)

**Skills per phase (use the `Skill` tool, do not paraphrase). It ships with SlashForge:**
- Phase I2 — `slashforge-debug`

## The deliverable

A findings report at `docs/slashforge/active/<issue-slug>/investigation.md` — five sections,
written as Markdown. The `<issue-slug>` is a short kebab name for the issue (from the issue
reference, or a summary of the symptom — **never a timestamp**), chosen at Phase I1; it names the
`active/<issue-slug>/` folder a later `/slashforge-code` or `/slashforge-fix` reuses. If
`active/<issue-slug>/` or `archive/<issue-slug>/` already exists, append `-2`, `-3`, … See
`slashforge-spec-home.md`.

Alongside the report, Phase I3 also writes `.slashforge/latest_investigation.json` — the
**investigation contract**, a machine-readable summary (`run_id` = the issue slug,
`reproduction_steps`, `root_cause`, `implicated_files`, `suggested_approach`, plus `source`, `severity` and `first_seen_version`) that `/slashforge-fix`
reads to patch the bug test-first without re-running discovery. `.slashforge/` is machine-local run
state; gitignore it.

**Summarise in chat — never paste the full report.** The file is the report; the chat gets the
one-line conclusion, the root cause, the path, and the hand-off line. Phase I3 carries the section
spec, the JSON contract and the exact hand-off wording.

Follow the workflow file as the source of truth for phase details and success criteria.
