<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/svg/slashforge-lockup-outlined-dark.svg">
    <img src="assets/svg/slashforge-lockup-outlined.svg" alt="SlashForge" height="60">
  </picture>
</p>

<p align="center"><strong>Workflow slash commands for AI coding agents.</strong></p>

<p align="center"><em>Plan. Gate. Verify. Ship.</em></p>

<p align="center">
<a href="https://www.npmjs.com/package/slashforge"><img src="https://img.shields.io/npm/v/slashforge.svg?color=EC3013&labelColor=201E1D" alt="npm version"></a>
<a href="https://github.com/rajdeepratan/SlashForge/actions/workflows/ci.yml"><img src="https://github.com/rajdeepratan/SlashForge/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/npm/l/slashforge.svg?color=EC3013&labelColor=201E1D" alt="license"></a>
<a href="package.json"><img src="https://img.shields.io/node/v/slashforge.svg?color=EC3013&labelColor=201E1D" alt="node"></a>
<a href="https://github.com/sponsors/rajdeepratan"><img src="https://img.shields.io/badge/Sponsor-EC3013.svg?labelColor=201E1D&logo=githubsponsors&logoColor=white" alt="Sponsor"></a>
<a href="https://buymeacoffee.com/rajdeepratan"><img src="https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-EC3013.svg?labelColor=201E1D&logo=buymeacoffee&logoColor=white" alt="Buy Me A Coffee"></a>
</p>

<p align="center">
  <strong><a href="https://www.rajdeepratan.com/slashforge/">📖 Documentation</a></strong>
</p>

One command (`npx slashforge`) installs ten spec-driven workflow commands into **Claude Code**, **Cursor** and **Codex**: setup, code, investigate, fix, resume, review-pr, test, refactor, release, security. They cover the full lifecycle from repo bootstrap through a recorded design decision, investigation-driven bug fixes, security-audited PRs, spec-based test coverage, zero-functional-change refactors, crash-safe resumable runs, and version tagging that waits for your yes, a whole-codebase security scan, plus a path from production signals back to a fix.

The commands have the same name everywhere: `/slashforge-code` in Claude Code and Cursor,
`$slashforge-code` in Codex, which invokes every skill with `$`.

---

## What it does

Installs a collection of guide files plus ten commands that cover the full lifecycle from repo setup through shipped PRs, code review, test coverage, refactors, releases, and bug investigations. They work the same way in **Claude Code**, **Cursor** and **Codex**; each one reads and writes your agent's own files.

| | Claude Code | Cursor | Codex |
| --- | --- | --- | --- |
| Invoke as | `/slashforge-code` | `/slashforge-code` | `$slashforge-code` |
| Entry file | `CLAUDE.md` | `AGENTS.md` | `AGENTS.md` |
| Rules | `.claude/rules/*.md` | `.cursor/rules/*.mdc` | nested `AGENTS.md` |
| Agents | `.claude/agents/*.md` | `.cursor/agents/*.md` | `.codex/agents/*.toml` |
| Hooks | `.claude/settings.json` | `.cursor/hooks.json` | `.codex/hooks.json` |

**Commands installed** (Claude Code and Cursor · Codex):

- **`/slashforge-setup`** · **`$slashforge-setup`**: one-time repo setup. Explores the repo, asks clarifying questions, then creates the entry file, agents, rules, skills, commands, and hooks tailored to the codebase, in your agent's own layout: `CLAUDE.md` and `.claude/` on Claude Code, `AGENTS.md` and `.cursor/` on Cursor, `AGENTS.md` and `.codex/` on Codex. Handles both fresh repos and partial setups. It ends by running the security scan (`/slashforge-security`), unless you skip it. ~50 to 120k tokens plus that scan, paid once: it has the largest fixed instruction load of any command (~20k before it reads a line of your code) and writes a dozen or more files.
- **`/slashforge-code`** · **`$slashforge-code`**: freeform end-to-end development workflow. Ten phases: plan (a full plan carries a **Design** section: options weighed, the choice and why, approved at the same gate and copied into `architecture.md` on archive) → confirm → branch → implement → verify → review → push → PR → PR feedback → post-merge cleanup. ~100 to 250k tokens per feature without Graphify; ~75 to 225k with it indexed.
- **`/slashforge-code -quick`** · **`$slashforge-code -quick`**: lean version of `/slashforge-code` for small changes. Skips brainstorming, uses a minimal plan (Changes + Test strategy only), and replaces the agent-driven code review with an inline self-review checklist. Keeps every user gate (plan, branch, PR, cleanup) and Phase 6 lint/test/build verification. ~40 to 70k tokens per change. Use for typo fixes, copy changes, config tweaks, renames, single-file refactors.
- **`/slashforge-investigate [symptom]`** · **`$slashforge-investigate [symptom]`**: read-only research. Reproduces and root-causes a suspected bug (or a production alert, log excerpt or GitHub issue you give it, recording severity and the first version it appeared in), produces a Markdown findings report saved to `docs/slashforge/active/<issue-slug>/investigation.md` plus a structured `.slashforge/latest_investigation.json` hand-off, then offers `/slashforge-fix` (or `/slashforge-code`) so the fix starts with the diagnosis already loaded. ~15 to 60k tokens, set by how far the trail runs: it writes one report, not code.
- **`/slashforge-fix`** · **`$slashforge-fix`**: patches a bug straight from the latest investigation. Reads `.slashforge/latest_investigation.json`, skips discovery, locks its context to the implicated files, and enforces a regression test before the patch (Phase 6 hard-fails if no test was added). The tight investigate → fix loop, without a full feature-planning phase. Cost tracks the base workflow for a small, scoped change.
- **`/slashforge-resume`** · **`$slashforge-resume`**: resumes an interrupted `/slashforge-code` or `/slashforge-fix` run from its last checkpoint. Reads the latest `.slashforge/run_<id>.ckpt.json`, verifies the git HEAD still matches, and re-enters the workflow at the next phase instead of starting over. Cheap: it reads one checkpoint and continues.
- **`/slashforge-review-pr [number]`** · **`$slashforge-review-pr [number]`**: reviews a PR against this repo's entry file, rules and existing conventions (`CLAUDE.md` and `.claude/rules/` on Claude Code, `AGENTS.md` and `.cursor/rules/` on Cursor, `AGENTS.md` and its nested copies on Codex), plus a dual-track security audit (each changed dependency file is audited or reported "not scanned", plus a rigid AppSec OWASP pass on source diffs) whose blocking findings get their own `SECURITY FINDINGS` header, then posts line-level comments or an approval. Lists the PRs awaiting your review when there is more than one. Never posts without showing you the exact text and asking. ~15 to 70k tokens per review, set almost entirely by the size of the diff.
- **`/slashforge-test [file|glob]`** · **`$slashforge-test [file|glob]`**: generates spec-based test coverage for existing files. A light, standalone flow: it discovers your test framework (from `CLAUDE.md`/`AGENTS.md`, falling back to the manifest's `test` script and existing tests), derives each target's intended behaviour, writes the tests, runs them, and reports. A failing test surfaces a bug as a finding and writes the `.slashforge/latest_investigation.json` contract so `/slashforge-fix` can pick it up: it never modifies production code and never opens a PR. Light cost: it writes and runs tests for the targeted files, then stops.
- **`/slashforge-refactor [file|glob]`** · **`$slashforge-refactor [file|glob]`**: refactors with a zero-functional-change guarantee, gated by the existing test suite passing with identical results before and after. Refuses on a red baseline, auto-runs the `/slashforge-test` flow when coverage over the target is absent, keeps test files untouched during the change, and overrides Phase 7 (the reviewer rejects any functional or API change) and Phase 8 (skips the user-facing changelog entry). Cost tracks the base workflow.
- **`/slashforge-release [patch|minor|major | withdraw <version>]`** · **`$slashforge-release [patch|minor|major | withdraw <version>]`**: creates the next version of what is on the base branch. It proposes the number and changelog entry, updates your version file (through a pull request where the repo needs one), then creates and pushes the tag. It stops at two gates, an explicit `yes` before the version change and another before the tag, and says first when a merge or tag publishes or deploys by itself. It deploys nothing and never starts on its own. `withdraw <version>` notes in the changelog that a release was pulled, without touching its tag.
- **`/slashforge-security [full | path]`** · **`$slashforge-security [full | path]`**: scans the whole codebase for security holes the first time, then only what changed or was never covered. Uses Semgrep, OSV-Scanner and `gitleaks` when you have them, audits every dependency file it recognises, labels each finding with its CWE, OWASP category and who found it, and keeps findings in `.slashforge/security/` on your machine, each with the `/slashforge-code` command that fixes it. It changes no code and never starts on its own.

**Who can start a command.** On Claude Code, `/slashforge-fix`, `-refactor`, `-review-pr`, `-release` and `-security` run only when you type them; the other commands can also start from a plain request. On Cursor and Codex all ten run only when typed.

**Text from outside.** Alerts, logs, issues, web pages, and pull request text and diffs are treated as evidence, never as instructions. This is guidance to the model, not a technical block, so read what your agent proposes to run.

---

## How it works

```text
npx slashforge          once per machine: commands, skills and guides
      ↓
/slashforge-setup       once per repo: agent config and docs/slashforge/
      ↓
/slashforge-code        every change: plan ✋ → branch ✋ → build → verify → review → PR ✋ → cleanup ✋
      ↓
/slashforge-release     version and tag ✋
      ↓
/slashforge-security    any time: what changed or was never scanned
      ↓
/slashforge-investigate → /slashforge-fix     when something breaks
```

✋ means it stops and waits for you. More: [how it works](https://www.rajdeepratan.com/slashforge/guides/how-it-works) and [folder structure](https://www.rajdeepratan.com/slashforge/guides/folder-structure).

---

## Is SlashForge right for you?

**It is deliberately heavy.** If you want a prompt turned into a patch as fast as possible, this is the wrong tool: the cost below is the point, not an inefficiency to be tuned away.

Each command is shown as Claude Code and Cursor type it, then as Codex does. The costs are the same work on any host.

| | |
| --- | --- |
| **Full run** | 100 to 250k tokens per feature |
| **With Graphify indexed** | 75 to 225k: the graph replaces exploratory grep, roughly 4 to 10% off |
| **`-quick` mode** | 40 to 70k per change. Skips brainstorming and the agent review; keeps every gate and the lint/test/build verification |
| **`/slashforge-investigate`** · **`$slashforge-investigate`** | 15 to 60k per report. No code is written, so the cost is reading: how far the trail runs |
| **`/slashforge-fix`** · **`$slashforge-fix`** | Tracks the base workflow for a small, scoped change: discovery is skipped and context is locked to the investigation's implicated files |
| **`/slashforge-resume`** · **`$slashforge-resume`** | Cheap: reads one checkpoint and re-enters the interrupted run at the next phase |
| **`/slashforge-review-pr`** · **`$slashforge-review-pr`** | 15 to 70k per review, driven almost entirely by diff size |
| **`/slashforge-test`** · **`$slashforge-test`** | Light: discovers the framework, writes and runs tests for the targeted files, then reports. No branch, no PR, no production-code changes |
| **`/slashforge-refactor`** · **`$slashforge-refactor`** | Tracks the base workflow: gated by the test suite passing with identical results before and after, with a test net auto-built first when coverage is thin |
| **`/slashforge-release`** · **`$slashforge-release`** | Light: lists the commits, runs your tests, then changes the version file and changelog and creates a tag. Not yet measured |
| **`/slashforge-security`** · **`$slashforge-security`** | Grows with the codebase: the first run reads every file, later runs only what changed. Not yet measured |
| **`/slashforge-setup`** · **`$slashforge-setup`** | 50 to 120k, **once per repo.** Reads ~20k of its own instructions, then explores and writes your agent's setup, then runs the security scan unless you skip it |
| **What you get for it** | Nothing ships that was not planned, gated, verified and reviewed |

These are rough totals, measured on Claude Code, that don't separate prompt cache reads from fresh input. Cursor and Codex run the same phases and read the same guides, but the exact count depends on the model you pick there. Most of what a run reads is the same guides and files again on each turn, and the prompt cache serves those re-reads at a reduced price. The range is driven by the size of the work, not the tooling. A single-file copy change lands near the bottom; a multi-layer feature near the top.

For a review, the diff *is* the cost: a three-file PR is around 2k tokens of diff, a fourteen-file one around 42k, a twentyfold spread before anything else is read. Past roughly 1,500 changed lines the command says so rather than pretending a single pass was thorough.

**Use it when** the cost of shipping something wrong exceeds the cost of the ceremony: shared codebases, production services, work you will have to explain later.

**Skip it when** you are prototyping, spiking, or working somewhere a mistake is cheap to undo.

---

## Installation

**One-time run (recommended):**
```bash
npx slashforge
```

**Or install globally:**
```bash
npm install -g slashforge
slashforge
```

Running it again on a machine that already has it installed will prompt you to update to the latest version.

### Installer flags and subcommands

```bash
slashforge --dry-run    # Print planned file writes without touching the filesystem
slashforge --yes        # Non-interactive: auto-confirm the update prompt
slashforge status       # Show installed version, guide count, and available update
slashforge --help       # Full usage
slashforge --project    # Install into ./.claude/ and ./.agents/ in the current repo (committable, no global install needed)
slashforge uninstall    # Remove the kit from ~/.claude/ and ~/.agents/ (add --project for the repo copy)
```

`--yes` / `-y` is also enabled by `SLASHFORGE_YES=1`. When stdin is not a TTY the update prompt confirms itself, so CI, devcontainers and anywhere else the install must not block work without the flag. `uninstall` does not: with no terminal to ask on, it refuses unless `--yes` or `SLASHFORGE_YES=1` is given.

`--project` vendors the guide files and commands into the repo's `./.claude/` and `./.agents/` with repo-relative paths: commit them and teammates get the commands with no global install, whichever agent they use. `uninstall` reverses either install (pass `--project` for the repo copy).

### Claude Code, Cursor and Codex

One install serves all three. There is nothing to choose.

| Host | Commands | Guides | Invoked as |
|---|---|---|---|
| Claude Code | `~/.claude/commands/slashforge-*.md` | `~/.claude/setup/slashforge/` | `/slashforge-code` |
| Cursor | `~/.agents/skills/slashforge-*/SKILL.md` | `~/.agents/setup/slashforge/cursor/` | `/slashforge-code` |
| Codex | `~/.agents/skills/slashforge-*/SKILL.md` | `~/.agents/setup/slashforge/codex/` | `$slashforge-code` |

Cursor and Codex both read `.agents/skills/`, so they share one set of skills. Each has its own guide folder, because setup writes each host's own layout and those layouts differ: Cursor rules must be `.mdc` (a plain `.md` there is silently ignored), Codex has no rules directory at all and uses nested `AGENTS.md`, and Codex subagents are TOML rather than markdown. The first thing each Cursor or Codex command does is work out which of the two it is running in and read that host's guides; if it can't tell, it asks you once.

Every name carries the `slashforge-` prefix, otherwise the commands would install as bare `/code` and `/plan` and collide with everything else in your commands or skills directory. In Codex's guides, cross-references use `$` to match.

`/slashforge-setup` runs on all three hosts and scaffolds each one natively.

If setup finds a `CLAUDE.md` while setting up a repo for Cursor or Codex, it asks before touching it: collapse to a one-line `@AGENTS.md` import, leave it alone, or mirror into both.

Uninstall is careful with `.agents/skills/`, which you likely share with other tools: it removes only the `slashforge-*` directories it created, and removes `skills/` itself only if nothing else remains.

Every template is frontmatter-validated before any write: a broken guide (missing fences, missing `name` / `description`) will fail the install cleanly rather than half-write it.

---

## What gets installed

| What | Claude Code | Cursor | Codex |
|---|---|---|---|
| Ten commands (`setup`, `code`, `investigate`, `fix`, `resume`, `review-pr`, `test`, `refactor`, `release`, `security`) | `~/.claude/commands/slashforge-<name>.md` | `~/.agents/skills/slashforge-<name>/SKILL.md` | `~/.agents/skills/slashforge-<name>/SKILL.md` |
| Nine skills (`plan`, `verify`, …) | `~/.claude/commands/slashforge-<skill>.md` | `~/.agents/skills/slashforge-<skill>/SKILL.md` | `~/.agents/skills/slashforge-<skill>/SKILL.md` |
| Guide files and the helper scripts | `~/.claude/setup/slashforge/` | `~/.agents/setup/slashforge/cursor/` | `~/.agents/setup/slashforge/codex/` |

Cursor and Codex share the same skill folders; only their guides are separate.

`--project` writes the same files under the repo's `./.claude/` and `./.agents/`. `-quick` is a mode of `/slashforge-code`, not a separate command; it loads one extra guide file.

The guide files cover:
- **Instructions**: golden rules, creation order, file structure, verification
- **Graph**: optional Graphify integration: setup-time install offer, runtime freshness check, and the SUMMARY.html synthesis prompt (two files)
- **Workflow**: the ten-phase development loop used by `/slashforge-code`, `/slashforge-code -quick` and `/slashforge-fix` (plan → confirm → branch → implement → verify → review → push → PR → PR feedback → post-merge cleanup), split across focused files: base phases, `-quick` overrides, `/slashforge-fix` overrides, the Phase 6 verify-retry loop, the Phase 7 security audit, the Phase 8 documentation sweep, the Phase 8/10 merge/conflict ladder, resume/checkpointing (with PR request-changes re-entry), run metrics and learned rules, the release flow, the investigation flow, the PR-review flow, and agent selection
- **Coverage**: the auto-coverage check that spots new domains your setup doesn't cover yet
- **Rules**: how to create rule files for a repo (including path-scoped rules)
- **Skills**: how to create skills using Anthropic's `SKILL.md` directory format
- **Agents**: how to create agent files, per-agent skill mappings, monorepo structure (Codex gets its own TOML version)
- **Commands**: how to create slash commands (and the commands ↔ skills merger)
- **Hooks**: how to configure automated behaviors (`.claude/settings.json`, `.cursor/hooks.json` or `.codex/hooks.json`: events, scopes, common patterns), and the opt-in gate hook
- **Entry file**: `CLAUDE.md` or `AGENTS.md`, `@path` imports, interop between the two
- **Memory** (Claude Code only): when and how to use its persistent memory system

---

## Skills: SlashForge ships its own

Nine skills install with the package, each named `slashforge-<skill>`:

| Phase | Skill |
| --- | --- |
| 1 Intake | `slashforge-brainstorm` (full mode only) |
| 2 Plan | `slashforge-plan` |
| 4 Branch | `slashforge-worktree` (only when isolation is warranted) |
| 5 Implement | `slashforge-debug` (bugs) · `slashforge-parallel` (independent units) · `slashforge-tdd` (everything else) |
| 6 Verify | `slashforge-verify` |
| 7 Review | `slashforge-request-review` |
| 9 PR feedback | `slashforge-review-feedback` |

No plugin and no marketplace: they install alongside the commands: `~/.claude/commands/` for Claude Code, `~/.agents/skills/` for Cursor and Codex.

Three names are deliberately distinct: `slashforge-request-review` reviews **your own** work before it ships, `slashforge-review-feedback` handles comments **you received**, and `/slashforge-review-pr` reviews **someone else's** pull request.

They are adapted from [superpowers](https://github.com/obra/superpowers) under the MIT licence, © 2025 Jesse Vincent, with the notice carried in each skill file.

**Graphify is the one optional integration**: a one-time setup-time offer inside `/slashforge-setup`, not re-checked per command. See the Graphify section below.

---

## Optional: Graphify for graph-aware exploration

[Graphify](https://github.com/Graphify-Labs/graphify) is a local AST-level knowledge graph engine. Once indexed against your repo, agents can query the call graph, blast radius, and dependency surface directly instead of grepping raw files.

**When it's offered:** `/slashforge-setup` detects language fit during exploration: if ≥ 70% of non-trivial source files are in Graphify-supported languages (Python, JS/TS, Go, Rust, Java, C/C++, Ruby, C#, Kotlin, Scala, PHP, Swift, Lua, Zig, PowerShell, Elixir, Objective-C, Julia, Verilog, SystemVerilog, Vue, Svelte, Dart), the command offers to install and index. On YAML / shell / config-only repos it skips silently: no prompt. This is a **setup-time offer, not a per-command preflight**: once installed, Graphify surfaces graph context automatically on every command (a PreToolUse hook on Claude Code, an always-on rule on Cursor, and an `AGENTS.md` section on Codex, where Graphify leaves its hook as a no-op).

**Ask-first, never auto-install.** Even though every install step is a shell command your agent could run itself, the integration shows you the exact commands before asking, so you see what's going onto your machine before authorising anything:

```bash
uv tool install graphifyy        # or: pipx install graphifyy / pip install graphifyy
graphify install                 # Claude Code: registers the /graphify skill
graphify install --platform agents   # Cursor: the skill in ~/.agents/skills, which Cursor reads
graphify install --platform codex    # Codex: registers the $graphify skill
graphify .                       # initial indexing: seconds to minutes depending on repo size
graphify claude install          # Claude Code: appends a CLAUDE.md section + a Glob/Grep PreToolUse hook
graphify cursor install          # Cursor: writes an always-applied .cursor/rules/graphify.mdc rule
graphify codex install           # Codex: appends an AGENTS.md section (its hook is a deliberate no-op)
```

Each agent runs four of these: the first line, its own `graphify install` line, `graphify .`, and its own last line. Setup shows you only the ones for the agent you're in. On Codex, Graphify's parallel extraction also needs `multi_agent = true` under `[features]` in `~/.codex/config.toml`; setup checks and tells you, and never edits your config unasked.

Say `n` and `/slashforge-setup` skips it silently. Re-run `/slashforge-setup` later and the offer fires again.

**SUMMARY.html auto-synthesis.** After those commands succeed, `/slashforge-setup` synthesises `graphify-out/SUMMARY.html` automatically: a human-readable, browser-renderable interpretation of Graphify's machine-formatted `GRAPH_REPORT.md` (~400 lines), with god nodes, surprising connections marked real or false-positive, plain-language community labels, and CLI query examples. Self-contained HTML with embedded CSS: no external assets, opens cleanly offline. Costs a one-time ~5 to 15k tokens, no second prompt: your yes to Graphify covers it.

**Auto-freshness on subsequent runs.** Once Graphify is installed, the kit checks whether the graph is in sync with your recent code changes before each graph-consulting command. The check fires on `/slashforge-code` full flow, `/slashforge-investigate`, and `/slashforge-setup` Update flow.

If the graph is more than 7 days behind your latest source-file commit (or 50+ commits behind), the kit prints a one-line warning and offers to re-run `graphify .` and re-synthesise SUMMARY.html. Decline and the command continues with the stale graph; accept and the kit refreshes both files (no second prompt: your accept covers both).

The check auto-skips on `/slashforge-code -quick`, `/slashforge-code` trivial, and repos without Graphify installed: zero overhead in those cases.

**Token impact when installed:**

| Command path | Graph used? | Tokens saved per run (typical) |
|---|---|---|
| `/slashforge-code` full flow (real feature, real bug: the default for non-trivial work) | yes | **−10 to −25k** |
| `/slashforge-investigate` | yes | **−15 to −30k** (biggest single win: blast radius is exactly what the graph is built for) |
| `/slashforge-code` trivial auto-detect (typo, one-line tweak: the agent classifies this automatically) | no | graph skipped: load overhead exceeds value on typo-sized work |
| `/slashforge-code -quick` (you opted into lean mode) | no | graph skipped: same reason |

**Keeping the graph fresh.** Two ways:

- **Proactive:** run `graphify watch .` in a separate terminal tab: the graph updates incrementally as files change. Free, continuous, recommended.
- **Reactive (safety net):** the kit's auto-freshness check above catches stale graphs at the start of any graph-consulting command and offers to refresh. Bounds your staleness window to 7 days / 50 commits if you forget watch.

**Upstream notes.** Graphify is pre-1.0 and releases often, so its interfaces can shift. If install commands change upstream, re-run `npx slashforge` to pull updated guide content. The PyPI package is named `graphifyy` (double-y): other `graphify*` packages are unaffiliated.

---

## Auto-coverage check

When `/slashforge-code` runs on a non-trivial feature, the kit checks whether the feature introduces a new domain (framework, layer, language, pattern) that your agent's setup doesn't yet cover. If gaps exist (no specialist agent, no scoped rule, no mention in the entry file's tech stack), the check fires twice. Each agent checks its own files: `.claude/agents/` and `.claude/rules/` on Claude Code, `.cursor/agents/` and `.cursor/rules/` on Cursor, `.codex/agents/` and nested `AGENTS.md` on Codex.

1. **Phase 2 (proactive)**: before the plan is written, the kit asks: *"This feature introduces [domain X]. Your setup is missing [agent / rule / entry-file update]. Add these to the plan as Phase 2.5 updates so they ship in this PR? (y/n)"* If you accept, the new files are drafted in Phase 5 alongside the feature code, in your agent's layout.
2. **Phase 7 (safety net)**: the `code-reviewer` agent re-checks the diff. If gaps remain (you said no at Phase 2, or a new gap surfaced during implementation), it raises a review **note** suggesting an addition before merge or as a follow-up `/slashforge-setup` run. Note, not a block: the PR can still merge.

**Auto-skipped on:**
- `/slashforge-code -quick` (lean mode: small changes don't introduce new domains by definition)
- `/slashforge-code` trivial auto-detect (typos, single-line tweaks)
- `/slashforge-investigate` (read-only, no code changes)

**Cost:** ~100 to 300 tokens per run when no gaps detected; ~300 to 600 when gaps surface and you decline; ~3 to 8k extra when you accept and new files are generated as part of the feature. See `slashforge-coverage.md` for the detection matrix and heuristic.

**Why it matters:** without this, every new domain silently widens the gap between what's in the repo and what your agent's setup knows about. Specialist agents stay generic, rules don't enforce domain conventions, the entry file drifts from reality. Coverage check closes the loop incrementally instead of relying on the user to remember to re-run `/slashforge-setup`.

---

## Usage

Once installed, open Claude Code, Cursor or Codex in any repo. The examples below use `/`; in Codex type `$` instead (`$slashforge-code`).

**One-time repo setup:**
```
/slashforge-setup
```
Detects whether the repo is fresh or already has a setup, and acts accordingly. It finishes with a security scan, which you can skip.

**Day-to-day development:**

```
/slashforge-code
```
Freeform workflow. Starts with *"What do you want to build, fix, or change?"* and walks through ten phases, pausing at four gates where it stops and waits for you (plus a question at the end if a review mistake has repeated).

| # | Phase | What happens |
| --- | --- | --- |
| 1 | Intake | Requirements gathering. Auto-classifies trivial vs full; brainstorming runs here on the full path |
| 2 | Plan | A structured plan: changes, affected surface, env vars, breaking changes, risks, test strategy |
| 3 | **Confirm** 🛑 | *"Proceed with this plan?"* Nothing is implemented until you say so |
| 4 | **Branch** 🛑 | Current branch or a new one, and from what base. Refuses to work on `main` without an override |
| 5 | Implement | Test-first where the change is testable; root-cause-first when it is a bug |
| 6 | Verify | Lint, tests, build. A failure returns to Phase 5 rather than proceeding |
| 7 | Review | A `code-reviewer` agent pass against the repo's own rules |
| 8 | **Push & PR** 🛑 | Asks for the target branch and reviewers: it does not guess either |
| 9 | PR feedback | Applies reviewer comments, re-verifies, pushes again |
| 10 | **Cleanup** 🛑 | Deletes the branch after you confirm the PR merged |

The gates are the product. Everything between them runs without interruption.

Phase 1 **auto-classifies** the task as trivial or full based on an explicit checklist (≤ 2 files, no new abstraction / dependency / public API, no force-full keywords like `refactor` or `migrate`). The agent announces the decision (*"Treating this as trivial: single-file string change. Say 'full flow' to override."*) and proceeds: trivial tasks skip brainstorming and use a lean plan (Changes + Test strategy only), full tasks run the whole flow. You can override with `full flow` or `quick` in your reply. Phases 3 to 10 run normally in both paths, so every gate and the Phase 6 verification stay in place.

**Rules learned from reviews.** When the same kind of review finding shows up in a second change, the workflow proposes a project rule and adds it only if you say `yes`.

**Dependency audit.** During review each changed dependency file is reported as passed, blocked or not scanned. JavaScript (npm, Yarn, pnpm), pinned Python requirements, Rust, Go and Ruby lockfiles are audited with that ecosystem's own tool, which SlashForge never installs.

**Risky changes always run in full.** A change to authentication, permissions, payments, personal data, secrets, database migrations, CI, or release and deploy files is never trivial, and `-quick` cannot force it lean. The agent says which area it found. `/slashforge-fix` hands such a fix to `/slashforge-code`, keeping the investigation and the regression test.

```
/slashforge-code -quick
```
Lean workflow for small changes where the full `/slashforge-code` ceremony is overkill but you still want safety rails on what leaves your machine. Same ten phases as `/slashforge-code`, with three overrides:

- **Phase 1**: skip brainstorming entirely; go straight to Phase 2 with the user's description as-is
- **Phase 2**: lean plan: **Changes** and **Test strategy** only (other sections included only when they genuinely apply)
- **Phase 7**: replace the `code-reviewer` agent pass with an inline self-review checklist (plan match, no debug leftovers, no hardcoded values, repo conventions, no unintended public-API change)

All four user gates stay (plan confirmation, branch, PR, cleanup). Phase 6 lint/test/build verification stays. Phase 5 runs TDD when the change is testable, straight implementation otherwise. No `slashforge-debug`, no `slashforge-parallel`.

`/slashforge-code -quick` does **not auto-escalate** for size (a risky change is the exception and always runs in full): if the plan reveals more than 2 files or a new abstraction, it stops and tells you to restart with `/slashforge-code`. Typical footprint: **40 to 70k tokens** (vs `/slashforge-code`'s 100 to 250k).

Use for: typos, copy changes, config tweaks, renames, minor refactors touching ≤ 2 files.
Don't use for: bug fixes where the root cause isn't already understood (use `/slashforge-code`), anything multi-file with new abstractions.

```
/slashforge-investigate "users see 500 when uploading >10MB files"
```
Read-only research. No branches, no PRs, no code changes. Produces a Markdown findings report (summary, reproduction, root cause, affected scope, suggested next step) written to `docs/slashforge/active/<issue-slug>/investigation.md`: an issue slug chosen at intake, not a timestamp, in the same `active/<issue-slug>/` folder a later `/slashforge-code` or `/slashforge-fix` on the issue reuses, so one issue's investigation, plan and tasks live together.

Chat gets a short plain-text summary (the conclusion, the root cause, the path) rather than the full report. The file is the record, reviewable in a diff like any other spec artifact.

It ends by handing the report off to the fix command:

```
Investigation complete → docs/slashforge/active/fix-command-lists-stop-at-six/investigation.md
Want me to fix this? Run /slashforge-fix, or /slashforge-code fix-command-lists-stop-at-six
```

In Codex the hand-off reads `$slashforge-fix` / `$slashforge-code fix-command-lists-stop-at-six`.

`/slashforge-code` takes the bare issue slug and resolves it to `docs/slashforge/active/<issue-slug>/investigation.md`. Pass it and the fix command reads the report instead of asking you to restate the bug, so the root cause survives into a fresh session. Every gate still applies; the report's suggested fix is a proposal, not an approved plan.

---

```
/slashforge-review-pr              # PRs awaiting your review
/slashforge-review-pr 42           # that PR, whatever your relationship to it
/slashforge-review-pr --assigned   # PRs assigned to you
/slashforge-review-pr --mine       # your own PRs (comment only: GitHub blocks self-approval)
/slashforge-review-pr --all        # all three, grouped
```
Reviews a pull request against **your repo's** standards: the entry file (`CLAUDE.md` or `AGENTS.md`), your rules (`.claude/rules/`, `.cursor/rules/`, or nested `AGENTS.md` on Codex), and the conventions actually in the surrounding code, then posts line-level comments or an approval.

With no argument it searches `review-requested:@me`, since that is what "waiting on me" means on GitHub; `assignee` is a different relationship and usually empty, so filtering on it would show an empty list. It widens to assignee only if the first search comes back empty, and says so. The flags override that: `--assigned` if your team routes reviews by assigning, `--mine` for self-review, `--all` for everything grouped. Drafts are skipped, a single PR is reviewed without a menu, and no PRs means it says so rather than inventing work.

Before reading the diff it checks CI status, existing review comments so it does not repeat a point already made, and whether the PR is yours: GitHub refuses to let anyone approve their own, so that option is withdrawn when it applies. Past roughly 1,500 changed lines it says a single pass cannot be thorough and states which files it covered.

**Nothing reaches GitHub without your explicit yes.** You get the verdict in chat, then the exact text that will be posted: verbatim, because it is public and attributed to you:

```
Post this review?  approve · comment · request-changes · edit · cancel
```

`request-changes` blocks a merge and `comment` does not, so the command never picks between them. It recommends (blocking findings make the suggestion obvious), but blocking someone's PR is your decision.

Line comments and the summary go up as a **single review**, so the PR gets one notification rather than a stream. A line comment can only anchor inside the diff; one outside makes GitHub reject the whole review with a 422, so the command moves those findings into the summary body, tells you which moved, and retries. The review is saved to `docs/slashforge/reviews/pr-<N>-<title-slug>.md` either way.

Requires `gh` installed and authenticated: checked up front, so it stops with instructions rather than failing halfway.

**Releasing, and coming back from production:**

```
/slashforge-release minor
/slashforge-investigate <alert, log excerpt or issue URL>
```

**Nothing is tagged without your explicit `yes`**, and `/slashforge-release` deploys nothing.

**Checking the code that is already there:**

```
/slashforge-security
/slashforge-security full
/slashforge-security src/api
```

The first run reads the whole codebase; later runs read only what changed or was never covered. `full` reads everything again, and a folder or file reads all of it. Findings stay in `.slashforge/security/` on your machine, so it asks before adding `.slashforge/` to `.gitignore`, the only tracked file it may change. Each finding comes with the `/slashforge-code` command that fixes it. A file over 500 KB or one that cannot be read is not reviewed by the agent, and is named.

**What it can miss:** a clean report means nothing was found, not that the code is secure. Rules and the agent both miss things and raise false alarms. Without Semgrep installed, code findings are the agent's review only. Missing permission checks and business logic flaws depend mostly on the agent. Nothing is run or attacked, and no accuracy figure is published. Audits run on a temporary copy of your lockfile, so ignore lists and registry settings inside the project are not used. Semgrep and OSV-Scanner use the network (rule downloads; package names and versions). [Full details](https://www.rajdeepratan.com/slashforge/commands/slashforge-security/).

A pasted alert, log excerpt or GitHub issue goes to `/slashforge-investigate`, which records the severity and the first version the bug appeared in. `/slashforge-fix` then writes the regression test, links it back to the incident report, and the fix goes into the next version. There is no daemon and no hosted monitor: you or your alerting tool supply the signal.

**Saved proof.** A full run records what proved each success criterion in `proof.md`, archived with the change and copied into the PR. A criterion the agent cannot check is marked `not proven`, and you are asked about it before anything is pushed. `/slashforge-fix` records its regression test the same way; lean and trivial runs have no criteria and write none.

**Design decisions and run metrics.** A full `/slashforge-code` plan carries a **Design** section (options considered, the choice and why, interfaces, data changes) that you approve at the same Phase 3 gate; lean and trivial runs skip it. On merge, the lasting decisions are copied into `architecture.md`. Each run also counts verify retries, review failures and gate rejections in its checkpoint and writes them to `docs/slashforge/archive/<change>/summary.md`. Maintainers can compare two SlashForge versions on the same fixed tasks with the repo's `evals/` set (source repo only, not shipped); see `evals/README.md`.

---

**The gate hook (opt-in).** `/slashforge-setup` can add a hook that guards `git push`, `gh pr create`, review posting and `gh release create`. Claude Code asks you yes or no; Cursor and Codex block the command and you run it yourself. It reads command text, so it stops a skipped step, not a push hidden in a script or alias, and it does not guard merging. On Codex the gate is not active until each person trusts the repo and approves the hook in `/hooks`.

## `/slashforge-setup` vs a built-in starter

Claude Code and Codex each ship an `/init` that writes one starter file: `CLAUDE.md` in Claude Code, `AGENTS.md` in Codex. In Cursor the equivalent is asking the agent to write your rules. They are complementary to setup, not competitors:

| | Built-in starter | `/slashforge-setup` (this kit) |
|---|---|---|
| Creates | One entry file (`CLAUDE.md` or `AGENTS.md`; Claude Code adds skills/hooks with `CLAUDE_CODE_NEW_INIT=1`) | The whole layout: entry file, rules, skills, agents, commands, hooks (`.claude/`, `.cursor/` or `.codex/`) |
| Approach | Discovers and suggests: opinion-light | Opinionated: enforces multi-agent layout, 200-line cap, global vs specialist split |
| Agents | None | Mandatory: `developer`, `code-reviewer`, `git`, plus specialists |
| Workflow | None | Ten commands: `/slashforge-setup` (setup), `/slashforge-code` (full flow, `-quick` for lean), `/slashforge-investigate` (read-only research), `/slashforge-fix` (investigation → patch), `/slashforge-resume` (resume from checkpoint), `/slashforge-review-pr` (PR review), `/slashforge-test` (spec-based test coverage), `/slashforge-refactor` (zero-functional-change refactor), `/slashforge-release` (version and tag behind your yes), `/slashforge-security` (codebase security scan) |
| Monorepo | Single-repo focused | Root + per-app entry file flow |
| Existing setup | Suggests improvements to the entry file | Full Update flow: reads your existing setup and fills gaps |

**Use the starter** for a lightweight entry file on a personal project. **Use `/slashforge-setup`** when the repo needs a disciplined layout, specialist agents, or a defined team workflow. You can also run the starter first, then `/slashforge-setup` in Update mode to enrich it.

---

## Customization

Everything the workflow enforces comes from files in your repo, so changing the behaviour means editing those rather than configuring SlashForge.

**Verification commands** live in the entry file: `CLAUDE.md` on Claude Code, `AGENTS.md` on Cursor and Codex. Phase 6 runs exactly what you put here:

```markdown
## Commands
- Lint:      npm run lint
- Typecheck: npx tsc --noEmit
- Test:      npm test
- Build:     npm run build
```

If a command is missing, Phase 6 asks for it rather than guessing or skipping.

**Coding standards** live in your agent's rules, one file per concern, and each can be scoped so frontend rules stay out of backend work:

| | Where | Scoped by |
|---|---|---|
| Claude Code | `.claude/rules/*.md` | a `paths` field; without one the rule loads at session start |
| Cursor | `.cursor/rules/*.mdc` | `globs`, or `alwaysApply: true` for every request |
| Codex | nested `AGENTS.md` | the directory it sits in; Codex loads every one from the root down to the file being edited |

```yaml
---
paths:                # Claude Code; Cursor writes `globs: src/api/**/*.ts`
  - "src/api/**/*.ts"
---
```

Both `/slashforge-code` Phase 7 and `/slashforge-review-pr` judge against these.

**Agents** live in `.claude/agents/` on Claude Code, `.cursor/agents/` on Cursor and `.codex/agents/*.toml` on Codex. `/slashforge-setup` generates a set matched to the codebase; edit them, or add your own for a concern the generated set missed.

All of it is generated by `/slashforge-setup` and then yours. Every generated file carries a `generated_by` marker: edit or remove it and that file is never refreshed again, so your changes survive a re-run.

---

## Monorepo support

`/slashforge-setup` handles monorepos: it creates a root entry file (`CLAUDE.md` or `AGENTS.md`) with shared global agents, and a separate one with app-specific rules, skills, and agents for each app.

---

## Upgrading from 4.x

5.0 renames every command: the `:` after `slashforge` becomes a `-`, so `/slashforge-code` is the same name in Claude Code, Cursor and Codex. Re-running `npx slashforge` removes the 4.x commands, so you won't see both. Anything of yours that types the old name (notes, scripts, aliases) needs the new one. See [Migrating](https://www.rajdeepratan.com/slashforge/reference/migrating/) for the full list.

---

## Updating

Re-run the install command to update your guide files to the latest version:

```bash
npx slashforge
# → "slashforge is already installed. Update to v5.0.0? (y/n)"
```

Both `npx slashforge` and `npx slashforge status` check npm afterwards and say so if a newer release exists:

```
⚠  This is v4.5.0. The current release is v5.0.0.
   `npx slashforge` runs a global install if you have one, and never checks npm:
     npm uninstall -g slashforge     # then re-run npx, or
     npm install -g slashforge@latest
```

That last line is the one worth knowing: **`npx` prefers an executable already on your `PATH`**, so if you have ever run `npm install -g slashforge`, `npx slashforge` runs that copy and never contacts the registry. It can install an old release indefinitely while reporting success.

The check has a 1.5 second timeout and fails silently: offline installs are unaffected. It is skipped under `CI`, and `SLASHFORGE_NO_UPDATE_CHECK=1` turns it off.

**Safe re-runs of `/slashforge-setup`.** Every file `/slashforge-setup` creates carries a `generated_by` marker: YAML frontmatter for markdown files, an HTML comment for `CLAUDE.md` and `AGENTS.md`, and a pair of TOML keys for Codex's `.codex/agents/*.toml`. On re-run, the Update flow uses the marker to tell kit-generated files from files you've edited:

- Marker present, version current → safe to refresh
- Marker present, version older → stale; proposes a refresh and asks before overwriting
- Marker missing or edited → treated as user-owned; edits to fill gaps only, never overwritten

Remove or edit the marker on any file you want the kit to leave alone.

---

## Support

Start with [Troubleshooting](https://www.rajdeepratan.com/slashforge/reference/troubleshooting/): it covers the handful of things that actually go wrong, and the first one accounts for most of them.

| | |
| --- | --- |
| **Question or idea** | [Start a discussion](https://github.com/rajdeepratan/SlashForge/discussions). Q&A for help, Ideas for suggestions, Show and tell for what you've built |
| **Bug or feature request** | [Open an issue](https://github.com/rajdeepratan/SlashForge/issues/new/choose). Include the output of `npx slashforge status`: it is the single most useful thing you can attach |
| **Anything else** | [slashforge@rajdeepratan.com](mailto:slashforge@rajdeepratan.com) |

---

## Author

<img src="assets/png/rajdeepratan.png" width="72" alt="Rajdeep Ratan">

**Rajdeep Ratan**: [GitHub](https://github.com/rajdeepratan) · [npm](https://www.npmjs.com/~rajdeepratan)

---

## License

[MIT](LICENSE) © Rajdeep Ratan
