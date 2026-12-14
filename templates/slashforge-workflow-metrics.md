---
name: SlashForge Workflow - Run Metrics
description: Counts verify retries, review failures and gate rejections during a run, stores them in the checkpoint, and writes them to the change's summary.md at archive time so runs can be compared.
---

# Run Metrics

Read with the checkpoint rules on any `/slashforge-code` or `/slashforge-fix` run.

## What is counted

| Key | Add one each time |
| --- | --- |
| `verify_retries` | Phase 6 runs a Localized Patch Generation attempt |
| `review_failures` | Phase 7 review or the security audit sends the change back to Phase 5 |
| `gate_rejections` | the user rejects a plan at Phase 3 or asks for changes to it |

Start all three at 0. Keep them in the checkpoint as `metrics`, a sibling of
`context_snapshot`, and rewrite the checkpoint atomically whenever one changes:

```json
"metrics": { "verify_retries": 1, "review_failures": 0, "gate_rejections": 0 }
```

A resumed run continues from the stored numbers. It never resets them.

## At archive time (Phase 10)

`.slashforge/` is gitignored, so the numbers must reach the repo. Before committing the archive
move, append this to `docs/slashforge/archive/<change-slug>/summary.md`, creating the file if
needed. Take `slashforge` from the `version` field of the kit's `meta.json`.

```markdown
## Run metrics
- slashforge: <version>
- command: <command>
- verify_retries: <n>
- review_failures: <n>
- gate_rejections: <n>
```

If the checkpoint is missing or has no `metrics`, write `unknown` as the value. Never estimate
a count from memory.
