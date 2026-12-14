---
name: SlashForge Workflow — Run Metrics
description: What a /slashforge-code or /slashforge-fix run counts in its checkpoint (verify retries, review failures, gate rejections) and how Phase 10 writes them to archive/<change>/summary.md, so runs can be compared across SlashForge versions.
---

# Run metrics

Read at Phases 3, 6, 7 and 10. A run is only comparable to another run if both counted the same
things. Three counters, kept in the checkpoint, and one place they survive.

## The counters

Kept in `metrics` on the checkpoint (`slashforge-workflow-resume.md`), written with it at the end of
every phase. Start every counter at `0`; never reset one on a resume.

| Counter | Increment when |
|---|---|
| `verify_retries` | Phase 6 runs a Localized Patch Generation — once per retry, **not** per failing command. A `proceed` after the Human Intervention Gate also counts as one |
| `review_failures` | Phase 7 returns the change to Phase 5 — a failed review pass, or a blocking security finding. Phase 9 reviewer rounds are **not** counted here |
| `gate_rejections` | The user answers a mandatory gate with a change request or a no instead of a yes. Keyed `plan` (Phase 3), `branch` (Phase 4), `pr` (Phase 8), `cleanup` (Phase 10, only a decline) |

A counter records what happened; it never changes what the workflow does. Do not skip a retry, soften a
review or avoid asking a gate to keep a number low.

## Where they land — `summary.md`

`.slashforge/` is gitignored, so the checkpoint is gone once the run is cleaned up. At Phase 10, in the
archive step and **before** the folder is moved, write `docs/slashforge/active/<change-slug>/summary.md`
(it moves with the folder to `archive/<change-slug>/summary.md`):

```markdown
# <change-slug> — Summary

**Shipped:** <merge date> · **PR:** #<n> · **SlashForge:** <version from meta.json>
**Command:** /slashforge-code | /slashforge-code -quick | /slashforge-fix | /slashforge-refactor

<one or two sentences: what shipped and why>

## Run metrics
| Metric | Value |
|---|---|
| Verify retries | <verify_retries> |
| Review failures | <review_failures> |
| Gate rejections | plan <n> · branch <n> · pr <n> · cleanup <n> |
```

Read the final counters from the last checkpoint. If the run has no checkpoint (a trivial run that
never wrote one), write the table with `0`s only if you watched the run; otherwise write
`not recorded` rather than guessing. Commit it with the archive move.

## Comparing versions

Maintainers compare two SlashForge versions on the same fixed tasks with the repo's `evals/` set
(SlashForge's own source repo only — it is not shipped to users). The harness reads these same
counters from a task's checkpoint, so what a user's run records and what the evals score are one
definition.
