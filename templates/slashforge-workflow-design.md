---
name: SlashForge Workflow - Design Record
description: The Design section of a full plan. Records the options weighed, the choice and why, is approved at the Phase 3 gate, and carries lasting decisions into architecture.md at archive time.
---

# Design Record

Read in Phase 2 of a **full** `/slashforge-code` run, and again at Phase 10 archive time.
Lean (`-quick`), trivial, `/slashforge-fix` and `/slashforge-refactor` runs skip it.

## Phase 2: write the section

Add `## Design` to `docs/slashforge/active/<change-slug>/plan.md`, between `## Approach` and
`## Files`:

```markdown
## Design
- **Options considered:** at least two real ones, one line each. If only one is viable, say why.
- **Choice:** the option taken.
- **Reason:** what decided it, tied to a requirement or a constraint.
- **Interfaces:** signatures, endpoints or CLI flags added or changed, or "none".
- **Data changes:** schemas, migrations or stored formats, or "none".
- **Lasting decision:** one sentence a future change must respect, or "none".
```

Do not invent a second option to fill the list. Do not restate the file list.

## Phase 3: the gate covers it

A full plan without a `## Design` section is incomplete: write it before asking for approval.
Present it with the plan. Approval of the plan is approval of the design. No extra gate.

If implementation shows the design is wrong, stop and return to intake, as for any plan change.

## Phase 10: keep what lasts

While archiving, if **Lasting decision** is not "none", add it to
`docs/slashforge/architecture.md` under `## Decisions`, newest first:

```markdown
- **<date> <change-slug>:** <the decision>. Reason: <the reason>.
```

If it replaces an earlier entry, edit that entry instead of adding a contradiction. Commit it
with the archive move. Never edit `constitution.md` here.
