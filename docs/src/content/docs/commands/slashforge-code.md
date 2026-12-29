---
title: /slashforge-code
description: End-to-end development workflow — plan, confirm, branch, implement, verify, review, PR. Add -quick for lean mode.
---

```
/slashforge-code
/slashforge-code -quick
/slashforge-code [file]
```

:::note
Using Cursor or Codex? Pick your agent in the header and every command on this page
changes with it. See [Hosts](/slashforge/reference/cli#hosts) for what else differs.
:::

The full development workflow, from an idea to a merged PR. Ten phases, run in
order, with four points where it stops and waits for you.

## Argument

The argument is optional. Pass a description, a file, or nothing:

```
/slashforge-code
/slashforge-code fix-command-lists-stop-at-six
/slashforge-code docs/spec.md
```

If the argument resolves to a **file**, it is read as the requirements document
and the usual "what do you want to build?" question is skipped — the document
already answered it. Anything else is treated as a free-form description, and
no argument at all means it asks.

The main source of those files is
[`/slashforge-investigate`](/slashforge/commands/slashforge-investigate). Pass its issue name and the
command reads `docs/slashforge/active/<issue-slug>/investigation.md`, so the root cause carries into
a fresh session instead of being retyped from memory.

A **full path** works as given, so `docs/spec.md` or any other requirements document is equally
valid. A leading `@` or `#` is stripped first, so a pasted mention still works.

:::note
A requirements document is an input, not an approval. Phase 1 still classifies
the task, Phase 2 still writes a plan, and the Phase 3 gate still waits for your
yes. A report's "suggested next step" is a proposal.
:::

## The gates

These are the point of the command. It will not proceed past any of them
without your answer:

| Phase | Gate |
| --- | --- |
| 3 | Plan confirmation |
| 4 | Branch decision — same branch, or new one plus base and name |
| 8 | PR target branch and reviewers |
| 10 | Branch cleanup after merge |

## The phases

| # | Phase | What happens |
| --- | --- | --- |
| 1 | Intake | Requirements gathering → `requirements.md`; auto-classifies trivial vs full |
| 2 | Plan | `plan.md` + `tasks.md` — changes, surface, env vars, breaking changes, risks, tests |
| 3 | **Confirm** | You approve the plan |
| 4 | **Branch** | You choose the branch strategy |
| 5 | Implement | TDD, systematic debugging, or subagent-driven as appropriate |
| 6 | Verify | Lint, tests, build, and convergence against the spec |
| 7 | Review | `code-reviewer` agent pass and [dependency audit](#dependency-audit) |
| 8 | **Push + PR** | You confirm target and reviewers; a diverged base is integrated with a merge (not rebase), stopping on conflict |
| 9 | PR feedback | Handles reviewer comments — re-enterable later via `/slashforge-resume`, which ingests PR request-changes |
| 10 | **Cleanup** | You approve branch deletion; the change is archived |

## Spec-driven artefacts

Each change keeps a Markdown trail under
[`docs/slashforge/`](/slashforge/commands/slashforge-setup#the-spec-home), not a
throwaway report:

| Phase | Writes |
| --- | --- |
| 1 Intake | `active/<change>/requirements.md` — WHAT & WHY |
| 2 Plan | `active/<change>/plan.md` + `tasks.md` — HOW & the checklist. A full plan includes a **Design** section |
| 3 Confirm | you approve the plan **and its Design**; no Phase 4 without it |
| 5 Implement | ticks each `- [ ]` in `tasks.md` as it lands |
| 6 Verify | converges — every success criterion met, every box ticked; writes `active/<change>/proof.md` |
| 10 Cleanup | copies the Design's lasting decisions into `architecture.md`, writes `summary.md` (run metrics and review findings), asks about a [repeated finding](#rules-learned-from-reviews), then moves `active/<change>/` to `archive/<change>/` on merge |

### The Design section

A full plan records *why*, not just *what*: **options considered** (at least two, with their
trade-offs), the **decision** and its reason, new or changed **interfaces**, and **data
changes**. You approve it at the same Phase 3 gate as the plan, so you can reject the decision
without rejecting the tasks. When the change merges, each lasting decision is copied into
`architecture.md` under `## Design decisions`, so the next contributor does not have to
rediscover it. Lean mode, trivial changes, `/slashforge-fix` and `/slashforge-refactor` skip it.

### Saved proof

A full run records what proved each success criterion in `proof.md`, which is
archived with the change and copied into the PR description:

| Result | Meaning |
| --- | --- |
| proven | a command ran and showed it |
| read | checked by reading a file, such as docs wording |
| checked by you | the agent could not check it and you did |
| accepted unchecked | the agent could not check it and you accepted that |

A criterion that fails is fixed and retried as usual. One that cannot be checked
is marked `not proven`, and before pushing the agent asks you about it. Nothing
is pushed while a row is still unproven. Lean and trivial runs have no success
criteria, so they write no proof.

### Run metrics

Each run counts its **verify retries**, **review failures** and **gate rejections** in the
checkpoint, and writes them to `archive/<change>/summary.md` at cleanup (`.slashforge/` is
gitignored, so the archive is where they survive). The counters only record what happened; they
never change what the workflow does. Maintainers use them to compare SlashForge versions on a
fixed task set (`evals/` in the source repo, not shipped).

Lean mode (`-quick`) and auto-classified **trivial** changes write a lean
`plan.md` + `tasks.md` and skip `requirements.md` — but they still get an
`active/<change>/` folder that is archived on merge, like every other change.

**Typical cost**

| Setup | Per feature |
| --- | --- |
| Without Graphify | **100–250k tokens** |
| With Graphify indexed | **~75–225k tokens** (−10 to −25k) |

The range is driven by the size of the feature, not by Graphify — a single-module
change lands near the bottom, a multi-layer feature near the top. Graphify shaves
roughly 4–10% off; it does not change the order of magnitude.

If you want a materially cheaper run, that lever is
[`-quick`](#lean-mode), not the graph.

## Lean mode

```
/slashforge-code -quick
```

For small, well-scoped changes where the full ceremony is overkill: single-file
fixes, copy changes, config tweaks, renames, refactors touching two files or
fewer. A [risky change](#risky-changes) never runs lean, even with the flag.

Typical cost: **40–70k tokens** — a far bigger saving than Graphify offers,
because it removes whole phases rather than making exploration cheaper. Lean
mode skips the graph entirely, so this figure is the same either way.

### What changes

| Phase | Full | Lean |
| --- | --- | --- |
| 1 Intake | Brainstorming | **Skipped** |
| 2 Plan | Six sections | **Changes + Test strategy only** |
| 3 Confirm | Gate | Kept |
| 4 Branch | Gate | Kept |
| 5 Implement | TDD / debugging / subagents | **One skill only** |
| 6 Verify | Lint, test, build | Kept |
| 7 Review | `code-reviewer` agent | **Inline self-review checklist** |
| 8–10 | Gates | Kept |

Every user gate survives. So does Phase 6 verification — that is where most of
the safety lives, and it is cheap.

### Lean mode is never inferred

Only an explicit `-quick` selects it. Describing a tiny change without the flag
runs full mode, whose Phase 1 auto-classification already handles trivial work
without the ceremony.

### When it bails out

Lean mode stops and recommends restarting in full mode if:

- the plan reveals more than two files, or a new module, abstraction, or dependency
- Phase 6 verification fails three times in a row on the same issue
- the self-review checklist fails on two or more items

It will not quietly do full-sized work under the lean header.

### Not for

New abstractions, work spanning multiple layers, ambiguous requirements, or bug
fixes where the root cause is not already understood — use full mode so
systematic debugging runs in Phase 5.

## Auto-classification

Phase 1 classifies the task as **trivial** or **full** against an explicit
checklist: two files or fewer, no new abstraction, dependency, or public API,
and no force-full keywords like `refactor` or `migrate`.

It announces the call — *"Treating this as trivial: single-file string change.
Say 'full flow' to override."* — and proceeds. Trivial tasks skip brainstorming
and use a lean plan; full tasks run everything.

Override in your reply with `full flow` or `quick`. Phases 3–10 run normally on
both paths, so every gate and the Phase 6 verification stay in place.

## Risky changes

A change to authentication, permissions, payments, personal data, secrets,
database migrations, CI, or release and deploy files is never treated as
trivial. It runs on the full path, with an approved design and the full review.

It is judged by what the change does, not only by its wording: "let support
delete users" changes permissions. When in doubt it counts as risky. A change
only to comments or documentation does not.

There is no override. With `-quick`, or a `quick` reply, the workflow says why
and runs in full anyway. The check runs again before verification, so a change
that turns out to be risky goes back to planning.

## Dependency audit

This audit covers the files of one change. For code and dependency files that have not changed, run
[`/slashforge-security`](/slashforge/commands/slashforge-security).

During review, every changed dependency file gets a result: **passed**, **blocked**
or **not scanned** with the reason. The result also goes in the pull request.

| File | Audit |
| --- | --- |
| `package-lock.json`, `npm-shrinkwrap.json` | `npm audit` |
| `yarn.lock` | `yarn audit` or `yarn npm audit` |
| `pnpm-lock.yaml` | `pnpm audit` |
| `requirements*.txt` with every line pinned | `pip-audit` |
| `Cargo.lock` | `cargo audit` |
| `go.mod`, `go.sum` | `govulncheck` |
| `Gemfile.lock` | `bundle-audit` |

High and critical vulnerabilities block, as does one with no severity given
(`pip-audit` and `govulncheck` findings always block). You can accept a finding
that has no severity by naming it, and the pull request records that. A high or
critical one cannot be accepted. An out-of-date lockfile counts as not scanned,
and `pip-audit` checks only the packages your file lists.

Anything else, such as `pyproject.toml`, unpinned requirements or `pom.xml`, is
**not scanned**, which does not block. SlashForge never installs an audit tool, and
a failed audit is never a pass. The agent reads each tool's output; only the npm
result is checked by code.

## Rules learned from reviews

Each serious review finding, and each pull request comment you had fixed, is
noted and saved when the finished change is archived. When the same kind of mistake shows up
in a second change, you are asked whether to add a rule:

```text
Add this rule? "Set a timeout and handle errors on every network call."
(seen in payments and export). Reply yes.
```

Only `yes` adds it to your project rules. A rule you turn down is not proposed
again, and existing rules are never edited. Telling two findings apart is the
agent's judgement, so read the rule before you answer.

## Auto-coverage check

On non-trivial features, the workflow checks whether the change introduces a new
domain — framework, layer, language, pattern — that your agent's setup does not
yet cover. If there is no specialist agent, no scoped rule, and no mention in the
entry file's tech stack, it fires twice. Each agent checks its own files:
`.claude/agents/` and `.claude/rules/` on Claude Code, `.cursor/agents/` and
`.cursor/rules/` on Cursor, `.codex/agents/` and nested `AGENTS.md` on Codex.

1. **Phase 2 (proactive)** — before the plan is written: *"This feature
   introduces [domain X]. Your setup is missing [agent / rule / entry-file
   update]. Add these to the plan so they ship in this PR?"* Accept and the new
   files are drafted in Phase 5 alongside the feature code.
2. **Phase 7 (safety net)** — the `code-reviewer` agent re-checks the diff. If
   gaps remain, it raises a **note**, not a block. The PR can still merge.

Skipped on `-quick`, on trivial auto-detect, and on `/slashforge-investigate`.

**Cost:** ~100–300 tokens when no gaps are found; ~300–600 when gaps surface and
you decline; ~3–8k when you accept and files are generated.

**Why it exists:** without it, every new domain silently widens the gap between
what the repo does and what your agent's setup knows. Agents stay generic, rules
stop matching, the entry file drifts. This closes the loop incrementally instead of
relying on you to remember to re-run `/slashforge-setup`.

## Skills per phase

These ship with SlashForge and are always available:

| Phase | Skill |
| --- | --- |
| 1 | `slashforge-brainstorm` (full mode only) |
| 2 | `slashforge-plan` |
| 4 | `slashforge-worktree` (only when isolation is warranted) |
| 5 | `slashforge-debug` (bugs) · `slashforge-parallel` (independent units) · `slashforge-tdd` (everything else) |
| 6 | `slashforge-verify` |
| 7 | `slashforge-request-review` |
| 9 | `slashforge-review-feedback` |

Phases 3, 8 and 10 use no skill — they are user gates and git operations the
workflow handles directly.

Every one of these ships with SlashForge. No plugin is required, and none is
checked for. See [Skills](/slashforge/guides/skills).
