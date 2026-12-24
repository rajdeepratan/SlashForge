---
name: Lean Mode Overrides
<!--target:claude-->
description: Overrides applied on top of the standard workflow when /slashforge-code is invoked with -quick. Skips brainstorming, uses a minimal plan, and replaces the agent-driven Phase 7 review with an inline self-review checklist. Every user gate and Phase 6 verification is preserved.
<!--/target-->
<!--target:agents-->
description: Overrides applied on top of the standard workflow when /slashforge-code is invoked with -quick. Skips brainstorming, uses a minimal plan, and narrows the Phase 7 review to an inline self-review checklist. Every user gate and Phase 6 verification is preserved.
<!--/target-->
---

Read only when `/slashforge-code` was invoked with `-quick`. Apply these overrides on
top of `slashforge-workflow.md` and `slashforge-workflow-agents.md`. Do not skip any phase
that is not listed in the table below — especially not the user gates.

## What lean mode is for

Small, well-scoped changes where the full `/slashforge-code` ceremony is overkill:
single-file fixes, copy changes, config tweaks, renames, minor refactors
touching ≤ 2 files.

**Not for:** new abstractions, work that touches multiple layers, ambiguous
requirements, bug fixes where the root cause isn't already understood (use full
mode so `slashforge-debug` runs in Phase 5).

Lean mode **does not auto-escalate** for size or difficulty. If you're unsure, use full `/slashforge-code` —
its fast path already handles trivial tasks without the ceremony.

**The one exception is risk.** Read `slashforge-workflow-risk.md` before anything else. For a risky
change (authentication, permissions, payments, secrets, migrations, CI, release and so on), say why,
ignore every override in this file and run the full path. There is no override.

<!--target:claude-->
**Code graph (Graphify) in lean mode:** skip it. If Graphify is installed and its
PreToolUse hook would normally surface a graph summary before Glob/Grep, that's
<!--/target-->
<!--target:codex-->
**Code graph (Graphify) in lean mode:** skip it. If Graphify is installed, its
`AGENTS.md` section still points you at the graph, and that's
<!--/target-->
<!--target:cursor-->
**Code graph (Graphify) in lean mode:** skip it. If Graphify is installed, its
always-applied rule still puts graph context in front of you, and that's
<!--/target-->
fine — but do not read `GRAPH_REPORT.md` proactively, do not run graph queries,
and **do not run the freshness check** described in `slashforge-graph.md` Runtime
section. The overhead (~2–5k tokens, plus ~50 for the freshness check) exceeds
the value on tasks small enough to reach for lean mode.

<!--target:claude-->
**`.claude/` coverage check in lean mode:** also skipped. The coverage check
(`slashforge-coverage.md`) detects when a feature introduces a new domain that needs
new agents/rules/`CLAUDE.md` updates.
<!--/target-->
<!--target:cursor-->
**Setup coverage check in lean mode:** also skipped. The coverage check
(`slashforge-coverage.md`) detects when a feature introduces a new domain that needs
new subagents/rules/`AGENTS.md` updates.
<!--/target-->
<!--target:codex-->
**Setup coverage check in lean mode:** also skipped. The coverage check
(`slashforge-coverage.md`) detects when a feature introduces a new domain that needs
new subagents/rules/`AGENTS.md` updates.
<!--/target-->

Tasks small enough for lean mode (typos,
copy changes, single-file refactors) don't introduce new domains by definition —
running the matrix scan would just be overhead. If the change really does
introduce a new domain, that's a signal to restart in full mode.

## Entry

Open with: **"What do you want to build, fix, or change? (Lean mode — I'll skip
brainstorming and go straight to a short plan.)"**

## Lean-mode overrides

| Phase | Standard behaviour | Lean override |
|---|---|---|
| **1 Intake** | `slashforge-brainstorm` | **SKIP** — first judge the description against `slashforge-workflow-risk.md`; if it is not risky, go straight to Phase 2 with it as-is |
| **2 Plan** | Full template: Changes, Affected surface, Env vars, Breaking changes, Risks, Test strategy | **LEAN** — writes a lean `plan.md` + `tasks.md` into `docs/slashforge/active/<change-slug>/`; pick the `<change-slug>` here, since brainstorm (which picks it on the full path) is skipped, and there is no `requirements.md`. Include only **Changes** and **Test strategy** — **no Design section**. If a section genuinely applies (e.g. a new env var was added), include it; otherwise omit it. Do not write "N/A" — a missing section *is* the N/A. |
| **3 Confirm plan** | User gate | **KEEP** |
| **4 Branch decision** | User gate | **KEEP** |
<!--target:claude-->
| **5 Implement** | TDD + systematic-debugging + subagent-driven as applicable | **ONE SKILL ONLY** — `slashforge-tdd` if the change is testable, else straight implement. Do not invoke `slashforge-debug` (lean mode is not a bug flow). Do not invoke `slashforge-parallel` (tasks are single-threaded by assumption) |
<!--/target-->
<!--target:agents-->
| **5 Implement** | TDD + systematic-debugging as applicable | **ONE SKILL ONLY** — `slashforge-tdd` if the change is testable, else straight implement. Do not invoke `slashforge-debug` (lean mode is not a bug flow). Do not invoke `slashforge-parallel` (tasks are single-threaded by assumption) |
<!--/target-->
| **6 Verify** | lint + test + build | **KEEP** — cheap, catches real regressions |
<!--target:claude-->
| **7 Code review** | `slashforge-request-review` + `code-reviewer` agent | **REPLACE** with the inline self-review checklist below |
<!--/target-->
<!--target:agents-->
| **7 Code review** | `slashforge-request-review` + a full review pass | **REPLACE** with the inline self-review checklist below |
<!--/target-->
| **8 Push + PR** | User gate | **KEEP** |
| **9 PR feedback** | `slashforge-review-feedback` if reviewer comments | **KEEP** (applies only if human reviewer comments) |
| **10 Cleanup** | User gate | **KEEP** |

<!--target:claude-->
## Inline self-review checklist (replaces Phase 7 agent pass)
<!--/target-->
<!--target:agents-->
## Inline self-review checklist (replaces the full Phase 7 pass)
<!--/target-->

Before handing off to Phase 8, check every item against the staged diff. Note each failed item in
`review_findings` (`slashforge-workflow-evals.md`):

- [ ] **Plan match** — every change listed in the Phase 2 plan is implemented; nothing extra has been added
- [ ] **No debug leftovers** — no `console.log` / `print` / commented-out blocks / `TODO` markers added in this change
- [ ] **No hardcoded secrets or environment values** — URLs, tokens, paths, account IDs all come from config/env
<!--target:claude-->
- [ ] **Repo conventions** — naming, file placement, and imports follow `.claude/rules/`
<!--/target-->
<!--target:cursor-->
- [ ] **Repo conventions** — naming, file placement, and imports follow `.cursor/rules/`
<!--/target-->
<!--target:codex-->
- [ ] **Repo conventions** — naming, file placement, and imports follow the nearest `AGENTS.md`
<!--/target-->
- [ ] **No unintended public-API change** — for a lean-mode task there should be none; if there is, stop and re-run in full mode
- [ ] **Dependency audit** — a dependency file changed: run `slashforge-workflow-security.md`, Track A, and state each `Dependencies:` line. A blocked one fails this checklist

If **any** item fails → return to Phase 5 and fix. If **2 or more** items fail on
the same task → stop and tell the user: *"This change isn't as small as lean mode
<!--target:claude-->
assumed. Recommend restarting with `/slashforge-code` (no `-quick`) so the full plan +
code-reviewer pass runs."*
<!--/target-->
<!--target:agents-->
assumed. Recommend restarting with `/slashforge-code` (no `-quick`) so the full plan +
full review pass runs."*
<!--/target-->

## When to bail out of lean mode mid-run

Stop and recommend the user restart with full `/slashforge-code` if **any** of the
following becomes true after Phase 2:

- The plan reveals more than 2 files, or a new module / new abstraction / new dependency
- Phase 6 verification fails 3 or more times in a row on the same issue
- The self-review checklist fails on 2+ items

Do not try to quietly do the full-sized work under the lean header — the user
passed `-quick` for a reason, and silently expanding scope violates that intent.

## Token footprint

Lean mode typically runs in the **40–70k token** range for a small change, vs
**100–250k** for full mode on the same task. Savings come from:

- skipping brainstorming (~10–15k)
- lean plan format (~3–5k)
<!--target:claude-->
- replacing the agent-driven Phase 7 review with the inline checklist (~10–25k)
<!--/target-->
<!--target:agents-->
- narrowing the Phase 7 review to the inline checklist (~10–25k)
<!--/target-->

The gates, Phase 5 TDD, and Phase 6 verification are preserved as-is — that's
where most of the remaining token cost sits, and also most of the safety.
