# Changelog

All notable changes to this project are documented here. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **`/slashforge-security`, the tenth command.** Scans the whole codebase for security holes, then only what changed or was never covered. It audits every dependency file it recognises, searches git history when `gitleaks` is installed, keeps findings on your machine and changes no code.
- **The security scan uses Semgrep, OSV-Scanner and `gitleaks` when they are installed.** Every finding names its CWE, its OWASP Top 10:2025 category and who found it, and a second check tries to disprove the findings only the agent made. It never installs a tool; a missing one is named with the command for your system.
- **`/slashforge-setup` runs the security scan** as its last step, and you can skip it.

## [5.4.0] - 2026-12-23

### Added
- **Rules learned from reviews.** A review finding of the same kind in a second change proposes a project rule, added only on a `yes`.
- **`/slashforge-release withdraw <version>`** records a pulled release in the changelog, behind a yes, without touching tags. New release entries are dated.
- **An opt-in gate hook ([#85](https://github.com/rajdeepratan/SlashForge/issues/85)).** `/slashforge-setup` can add a hook that guards push, PR creation, review posting and GitHub release creation: Claude Code asks you, Cursor and Codex block the command. It reads command text, so it does not catch a push hidden in a script or alias. On Codex the gate is not active until each person trusts the repo and approves the hook in `/hooks`.
- **`/slashforge-release` — creates a version and its tag, the ninth command.** Proposes the next version and changelog entry, updates the version file (through a pull request where the repo needs one), then creates and pushes the tag. An explicit `yes` before the version change and another before the tag; it says first when a merge or tag publishes or deploys by itself. It deploys nothing, and is installed with model invocation off on every host. New guides: `slashforge-workflow-release.md`, `slashforge-workflow-evals.md`.
- **A Design record in the plan.** A full `/slashforge-code` plan now carries a `## Design` section: options considered, the decision and its reason, interfaces and data changes. It is approved at the existing Phase 3 gate (no eleventh phase, still four gates), recorded as `design_approved` in the checkpoint, and a full run cannot reach Phase 4 without it. Lean (`-quick`), trivial, `/slashforge-fix` and `/slashforge-refactor` plans skip it. On archive, the lasting decisions are copied into `architecture.md` under `## Design decisions`.
- **Run metrics.** Each run counts verify retries, review failures and gate rejections in its checkpoint (`metrics`) and Phase 10 writes them to `archive/<change>/summary.md`, since `.slashforge/` is gitignored. The counters record what happened and never change what the workflow does.
- **`evals/` — a fixed task set to compare SlashForge versions** (`quick-change`, `full-feature`, `fix-bug`, `add-tests`) with `scripts/evals.js prepare | score | compare`. The agent run is manual; the fixtures and scoring are deterministic. Source repo only: not in the published package, no new dependency.

### Changed
- **The spec home is described in full.** `/slashforge-setup` now has a shape for `constitution.md`, `architecture.md` and `status.md`, and a re-run keeps the sections you added. A change is listed under Active in `status.md` when it is planned.
- **The dependency audit covers more than npm.** Every changed dependency file is passed, blocked or "not scanned": npm, Yarn, pnpm, pinned Python requirements, Rust, Go and Ruby lockfiles. A vulnerability with no severity blocks unless you accept it.
- **GitHub Flow is the default branching strategy.** Setup records the strategy a repo already uses, and GitHub Flow when there is no clear one.
- **The proof for every success criterion is saved.** A full run (and `/slashforge-fix`) writes `proof.md`, which is archived with the change and copied into the PR. A criterion that cannot be checked is marked `not proven` and you are asked about it before the push.
- **Risky changes always take the full path.** A change to authentication, permissions, payments, personal data, secrets, database migrations, CI, or release and deploy files is never trivial and cannot be run with `-quick`. `/slashforge-fix` hands it to `/slashforge-code`. The check runs at intake and again before verification.
- **Docs show the whole picture.** New "How it works" and "Folder structure" pages with diagrams and a command chooser, and fixes for stale report paths and formats, the list of files written, and Codex's layout.
- **On Claude Code, `/slashforge-fix`, `-refactor` and `-review-pr` run only when you type them ([#105](https://github.com/rajdeepratan/SlashForge/issues/105)),** as `-release` does. `code`, `investigate`, `test`, `setup` and `resume` can still be started from a plain request.
- **Outside text is treated as evidence.** The workflow, investigate, fix, review-pr, resume and review-feedback guides now say that text in an alert, log, issue, web page, or PR text or diff is never an instruction to run commands or act on requests, apart from review feedback you asked it to address. It is guidance to the model, not a technical block.
- **`/slashforge-investigate` takes production signals.** Besides a symptom it now accepts an alert, a log excerpt, a GitHub issue (fetched with `gh`), and records `severity` and `first_seen_version` (plus `source` and `incident_ref`) in the report and the hand-off contract. There is no daemon and no hosted monitor; you or your alerting tool supply the signal. The new contract keys are optional for `/slashforge-fix`, so older contracts still work.
- **`/slashforge-fix` closes the loop to the incident.** The regression test now names the incident report, the report gains a `## Resolution` section naming the test, and the PR carries an Incident line.
- **Command count is nine** wherever it is written by hand: README, `package.json` description, the docs home page (now a 3x3 grid), install/introduction/CLI/trust pages. The docs gain a `/slashforge-release` page and the production-signal, Design and run-metric sections.

### Fixed
- **`/slashforge-review-pr` and the workflow no longer describe HTML reports.** The command file told the agent to write an HTML review into a shell that is no longer shipped, and the workflow named an old HTML investigation report; both now name the Markdown files.

## [5.3.1] - 2026-10-09

### Fixed
- **Command enumerations that still stopped at six/four ([#106](https://github.com/rajdeepratan/SlashForge/issues/106)).** The post-install closing message listed only seven of the eight commands (omitting `/slashforge-test` and `/slashforge-refactor`), a source comment and a test name still said "four commands", and the landing page's "What it costs" showed six tiles. The closing message now names every command — guarded by a regression test asserting it lists every `COMMAND_FILES` entry — the comments are count-agnostic so they will not drift on the next addition, and the landing page gains test and refactor cost tiles.

## [5.3.0] - 2026-10-09

### Added
- **Merge/conflict ladder (Phase 8 & Phase 10).** A new workflow guide gives the change-shipping flow a single, gated way to integrate a base branch that has advanced under an already-pushed PR branch: fetch, report how far ahead/behind, then **merge `origin/<base>` (not rebase)** so the PR updates with a plain non-force push. A clean merge continues on its own; a conflict stops with the list of conflicted files and never auto-picks a side. Used on a Phase 8 push rejection, on the Phase 10 base pull, and before a resume feedback re-entry.

### Changed
- **PR request-changes can be ingested by `/slashforge-resume`.** Reviewer feedback usually arrives after the run has ended, so the Phase 8 checkpoint now records the PR number and `/slashforge-resume` uses it: it fetches the PR's review state with `gh`, and on `CHANGES_REQUESTED` (or unresolved threads) re-enters Phase 9 to work the comments — running the conflict ladder first if the base moved. If `gh` is unavailable it stops rather than guessing. The `slashforge-review-feedback` discipline now carries the concrete `gh` fetch-and-classify recipe.
- **Investigation and PR-review reports are Markdown, named the spec-driven way.** `/slashforge-investigate` now writes `docs/slashforge/active/<issue-slug>/investigation.md` — an issue slug rather than a timestamp, in the same `active/<issue-slug>/` folder a later `/slashforge-code` or `/slashforge-fix` reuses — and `/slashforge-review-pr` writes `docs/slashforge/reviews/pr-<N>-<title-slug>.md`. Both are plain Markdown: the HTML report shell and its `slashforge-splice.js` / `slashforge-open.sh` helpers are retired (an upgrade removes them from a prior install), reports are no longer opened in a browser, and `/slashforge-code <issue-slug>` resolves the investigation from the `active/<issue-slug>/` folder.

## [5.2.1] - 2026-10-09

### Fixed
- **README:** the per-command list and the token-cost table still stopped at the original six commands, omitting `/slashforge-test` and `/slashforge-refactor` (shipped in 5.2.0). Both sections now document all eight.

## [5.2.0] - 2026-10-09

### Added
- **`/slashforge-test` — spec-based test coverage.** A new light, standalone command that raises test coverage for existing files without the full ten-phase workflow. It discovers the repo's test framework (from `CLAUDE.md`/`AGENTS.md`, falling back to the manifest and existing tests), derives each target's intended behaviour, writes spec-based tests, runs them, and reports. A failing test surfaces a bug — it never modifies production code, and writes the full `.slashforge/latest_investigation.json` contract so `/slashforge-fix` can consume it. No branch, no PR.
- **`/slashforge-refactor` — zero-functional-change refactoring.** A new command that inherits the base workflow but enforces a zero-functional-change rule, gated by the existing test suite passing with identical results before and after. It refuses on a red baseline, auto-runs the `/slashforge-test` flow to build a net when coverage over the target is absent, keeps test files untouched during implementation, and overrides Phase 7 (reviewer rejects any functional/API change) and Phase 8 (skips the user-facing changelog entry).

## [5.1.1] - 2026-10-08

### Fixed
- **Phase 6 `abort` rolls back the whole implementation attempt.** The retry loop recorded its `baseline_commit` at the start of Phase 6, so `abort` kept Phase 5's work and discarded only the retry patches — and it contradicted the resume checkpoint, which records `baseline_commit` as the pre-Phase-5 commit. The baseline is now recorded once at the start of Phase 5 (the pre-implementation state) and used consistently by the retry loop, the localized-patch diff, and `/slashforge-fix`; `abort` now `git reset --hard`s the whole attempt, and the odd `git stash create` snapshot for uncommitted work is gone.

## [5.1.0] - 2026-10-08

### Added
- **`/slashforge-fix` — the investigate → code loop.** A new command that patches a bug straight from a `/slashforge-investigate` finding. `/slashforge-investigate` now also writes a structured contract to `.slashforge/latest_investigation.json` (`run_id`, `reproduction_steps`, `root_cause`, `implicated_files`, `suggested_approach`); `/slashforge-fix` reads it, skips discovery, locks its context to the implicated files, enforces a regression test before the patch, and hard-fails Phase 6 if the diff added no test.
- **`/slashforge-resume` — state resumption.** The change-shipping workflow now writes an atomic checkpoint (`.slashforge/run_<id>.ckpt.json`) at the end of every phase; `/slashforge-resume` reads the latest one, verifies the git HEAD still matches, and re-enters the run at the next phase instead of starting over.
- **Dual-track security audit (Phase 7 and `/slashforge-review-pr`).** Track A runs `npm audit --json` on dependency-file diffs and blocks on High/Critical advisories (parsed by the new shipped `slashforge-audit.js`); Track B is a rigid AppSec OWASP pass over source diffs. Any blocking security finding halts Phase 7 before a PR is opened; the standalone review renders them in red under a `SECURITY FINDINGS` header.
- **Automated documentation sweep (Phase 8).** Before pushing, the workflow prepends a Keep a Changelog snippet under `CHANGELOG.md`'s `## [Unreleased]` header, applies targeted `README.md` updates for public-interface changes, and commits them as `docs: auto-update changelog and readme for <feature>`.

### Changed
- **Phase 6 is a localized retry micro-state machine.** A failed lint/test/build now triggers up to three constrained, single-shot localized patches (scoped to the implicated files, plan read-only) before escalating to a human-intervention gate (`proceed` to re-run, `abort` to `git reset --hard` back to the pre-verify commit) — instead of bouncing straight back to replanning.
- **Node requirement raised to the current LTS, Node 24.** `package.json` `engines` is now `>=24` and CI runs on Node 24.

## [5.0.0] - 2026-10-08

### Breaking
- **Commands are `/slashforge-name` on every host.** Claude Code's `/slashforge:code` is now `/slashforge-code`, the same as Cursor; Codex keeps `$slashforge-code`. Claude Code's commands install as flat `~/.claude/commands/slashforge-*.md` files, and `npx slashforge` removes the 4.x `commands/slashforge/` files by name (your own files there are kept). See the migration guide.
- **Kit files are named `slashforge-*`.** The guides and helper scripts SlashForge installs (`slashforge-workflow.md`, `slashforge-splice.js`, …) drop the old `forge-` prefix. `npx slashforge` removes the `forge-*` ones a 4.x install left; nothing to do by hand.

### Added
- **Cursor and Codex support, from the same install.** `npx slashforge` now sets up Claude Code, Cursor and Codex together; there is no flag to choose. Cursor and Codex share one skill set in `~/.agents/skills/` (`/slashforge-code` in Cursor, `$slashforge-code` in Codex), and each reads its own guides from `~/.agents/setup/slashforge/cursor/` or `…/codex/`, so setup writes each host's native layout: `.mdc` rules and `.cursor/hooks.json` in Cursor, nested `AGENTS.md` and TOML subagents in Codex. `status` and `uninstall` cover both locations.

- **Spec-Driven Development spec home and lifecycle.** `/slashforge-setup` now scaffolds `docs/slashforge/` — `constitution.md`, `architecture.md`, `status.md`, and `active/`/`archive/` — as the Markdown source of truth, and `/slashforge-code` folds a propose → apply → archive lifecycle into its phases: brainstorm writes `active/<change>/requirements.md`, plan writes `plan.md` + `tasks.md`, verify converges against the spec (every success criterion met, every task box ticked), and post-merge cleanup archives the change. Design specs and plans are Markdown now instead of HTML; the investigation report stays HTML. Generated rules reference `constitution.md` rather than restate it.

### Fixed
- **Graphify is set up and described per agent.** `graphify install` alone registers Graphify's skill with Claude Code only; setup now runs `graphify install --platform codex` on Codex and `--platform agents` on Cursor. On Codex, Graphify's hook is deliberately a no-op and its `AGENTS.md` section carries the graph guidance, which the guides and docs now say, and setup checks for the `multi_agent = true` setting Codex needs.
- **On Cursor and Codex the four commands run only when you type them.** Both let the agent start a skill on its own when a prompt looks relevant, which could begin a full `/slashforge-code` run unasked. The command skills now opt out in each host's own way: `disable-model-invocation: true` for Cursor, `agents/openai.yaml` with `allow_implicit_invocation: false` for Codex. The nine discipline skills stay available to the workflow.
- **Setup teaches Cursor and Codex their own command format.** The commands guide showed them Claude Code's fields (`allowed-tools`, `argument-hint`, `$ARGUMENTS`), which they ignore, and never mentioned Codex's `agents/openai.yaml`.
- **The Cursor and Codex guides describe their own host.** Cursor's no longer expect a Graphify hook (Graphify writes a rule there), and no guide speaks as Claude or names Claude Code's tools as the host's. Each command now trusts the agent's own knowledge of which product it runs in before looking at `.cursor/` or `.codex/` folders.
- **`status` reports installs from older releases.** On a machine still set up by 4.x, it showed 0 commands; on one set up by v2, it said nothing was installed. `status` now lists commands left by 4.x, v3 or v2 under their own heading, by the names you typed, and says whether the next install replaces them (4.x) or they are safe to delete (v2, v3).
- **`uninstall` keeps your own files in `setup/slashforge/`** ([#82](https://github.com/rajdeepratan/SlashForge/issues/82)). The commands folder already lost only the files the kit installed, and was kept if anything else was in it; the guides folder was deleted wholesale, taking any file you had put there with it. It now gets the same care: the kit's guides, assets, `meta.json` and any older `forge-*.md` guide are removed, the folder goes only once it's empty, and uninstall says what it kept. A folder holding only your files no longer counts as an install for `status`, the update prompt or a second uninstall. Found by [Stephane Pareilleux](https://github.com/spareilleux).

## [4.5.0] - 2026-09-25

Every fix below was found by [Stephane Pareilleux](https://github.com/spareilleux), who audited 4.4.3 in his course [SlashForge: Workflow Commands for Claude Code](https://spareilleux.github.io/learn/slashforge/). He ran the installer in a sandbox and the commands through a model, and published a reproduction for each finding. Thank you.

### Fixed
- **`--dry-run` lists every file the install writes.** It built its own list from the guides and the four commands, so it announced 21 files while 4.4.3 wrote 32: the nine skills and the report assets were missing. The preview and the install now share one list, `plannedWrites`, and a test compares them in both directions.
- **The dry run labels guides as `render`.** Guides have been rendered since 4.4.1, but the preview still said `copy`. Only the assets are copied verbatim.
- **The README's "What gets installed" table describes the current layout.** It still showed three commands in `commands/forge/`; the kit installs four commands and nine skills in `commands/slashforge/`.
- **`uninstall` no longer runs unprompted without a terminal.** `--yes` switched itself on whenever stdin was not a TTY, which was meant for the update prompt but also answered the uninstall question, so a script removed the kit without anyone saying yes. Uninstall now needs `--yes` (or `SLASHFORGE_YES=1`) when there is no terminal to ask on, and says so. Updating in CI is unchanged.
- **The frontmatter check accepts what Claude Code accepts.** A folded (`>`) or literal (`|`) YAML description, or a plain value continued on an indented line, was refused as invalid; so was a closing `---` with trailing whitespace.
- **Setup's size check sees skill folders.** Step 9 ran `wc -l CLAUDE.md .claude/**/*.md`, and bash without `globstar` reads `**` as one folder deep, so a `SKILL.md` was never counted. It now uses `find`, exits non-zero on any file over its limit, and skips the kit's own files in a project install.
- **The setup guides agree on skills.** `forge-instructions.md` listed Claude skills as flat `.claude/skills/*.md` files under a 200-line rule, while `forge-skills.md` asked for `<name>/SKILL.md` under 500. Both now say the folder form, 200 lines for every generated file and 500 for a `SKILL.md`.
- **The open helper's test can fail.** It asserted exit 0 on a missing file, which the helper returns on every path, and on a desktop it really launched the system opener. The openers are now stubbed on `PATH`, and the test checks which one ran and with what.
- Installer comments that still described the `forge/` layout and three entry points.

### Changed
- **Documents and review payloads are built by shipped scripts, not inline `node -e`.** `forge-splice.js` and `forge-review-payload.js` install next to the report shell. A Bash permission rule matches by prefix, so allowing the old `node -e '<script>'` meant allowing any node code; each file can now be allowed by its own path.

### Added
- **A warning when a global install shadows a project one.** Claude Code prefers personal commands over project ones, so a teammate with SlashForge in `~/.claude` silently runs that copy instead of the one committed to the repo. `status --project` and `--project` installs now say so and how to remove the global copy.

## [4.4.3] - 2026-09-14

Docs site only. No change to any command, skill, or installed file — the
published package is identical to 4.4.2.

### Changed
- **Docs site dependencies updated.** `astro` 7.1.6 → 7.2.8, `sharp` 0.35.3 → 0.35.4, `svgo` 4.0.2 → 4.1.0, `js-yaml` 4.3.1 → 4.3.2, `nanoid` 3.3.16 → 3.3.19. All within-major; the docs build, the internal-link check and the accessible-name check pass on all of them.
- **The v4.0.0 breaking-changes notice is gone from the README.** The `/forge:` → `/slashforge:` rename shipped four minor versions ago and the notice was the first thing a new reader met. The [migration guide](https://www.rajdeepratan.com/slashforge/reference/migrating/) still covers it.

## [4.4.2] - 2026-08-14

### Changed
- **`/slashforge:investigate` is a dispatcher plus a workflow file too, matching `/slashforge:code` and `/slashforge:review-pr`.** The command file carried the findings-report spec, the splice command, the open helper and the hand-off wording inline at 143 lines, while `forge-workflow-investigation.md` restated the same three phases in summary — so I3 existed twice, in two levels of detail, and the two could drift. The detail now lives once, in Phase I3 of the workflow file, leaving a 51-line dispatcher.
- **The investigation flow no longer defers back to the command file.** `forge-workflow-investigation.md` pointed at `investigate.md` for the fragment spec, the splice command and the browser-open snippet — a workaround for guides not being rendered, which meant a guide could not name a sibling by absolute path. 4.4.1 fixed that, so the guide names `forge-report-shell.html` and `forge-open.sh` directly.

## [4.4.1] - 2026-08-14

### Changed
- **`/slashforge:review-pr` is a dispatcher plus a workflow file now, the same shape as `/slashforge:code`.** The command file carried all seven steps inline at 301 lines — the largest template in the kit — while `code.md` stayed at 70 by delegating to `forge-workflow.md`. The phase detail moved to `forge-workflow-review-pr.md`, and the steps are named `Phase R1`–`R7` to match the `I1`–`I3` naming the investigation flow already used. Nothing about what the command does or the order it does it in has changed.

### Fixed
- **Guide files are rendered rather than copied.** Guides were installed with `copyFileSync`, so a `{{INSTALL_PATH}}` in one would ship as the literal placeholder and the agent would splice against a path that does not exist. No guide used a placeholder until now, and `forge-workflow-review-pr.md` names `forge-report-shell.html` by absolute path. Rendering is a no-op for every other guide; assets are still installed verbatim, since `forge-open.sh` is executed as-is.

## [4.4.0] - 2026-08-08

### Added
- **`install` and `status` say when the copy you ran is out of date.** The installer reported its own version, so a stale copy looked exactly like a current one — and `npx` prefers an executable already on `PATH`, meaning a single `npm install -g slashforge` makes `npx slashforge` install that old release forever without ever contacting the registry. Both commands now ask npm for the current release when they finish and print the fix if the running copy is behind. 1.5 second timeout, every failure silent, honours the configured registry, skipped under `CI`, and `SLASHFORGE_NO_UPDATE_CHECK=1` turns it off.

## [4.3.1] - 2026-08-02

Documentation only. No change to any command, skill, or installed file.

### Changed
- **The README leads with what it costs.** "Is SlashForge right for you?" now sits before the install instructions rather than leaving the token figures scattered through command bullets, where someone deciding whether to install would not find them. It states plainly that the cost is the point rather than an inefficiency, and says when to skip the tool entirely.
- **The ten phases are a table, with the four gates marked.** The README said "ten phases" and then listed them starting from Plan — Intake was missing and Push & PR was split in two. Each phase now says what actually happens.
- **A Customization section.** Nothing documented where Phase 6's verification commands come from, which is the first thing anyone changes. It covers `CLAUDE.md` commands, path-scoped rules using the real `paths` frontmatter field, and the `generated_by` marker that lets edits survive a re-run.
- Added *"Guardrails, not autocomplete."* under the tagline.

### Fixed
- The README claimed **five** slash commands. There are four — `-quick` is a mode of `/slashforge:code`, not a command of its own.
- The docs site's meta description listed only three commands, omitting `/slashforge:review-pr`.
- Tidied the package description, which had a stray space before its full stop and a missing comma between two commands.


## [4.3.0] - 2026-08-02

**SlashForge no longer references the superpowers plugin at all.** Nothing invokes it, checks for it, or behaves differently when it is present. The three capabilities that were still optional in 4.2.0 now ship as SlashForge skills.

### Added
- **`slashforge:worktree`** (Phase 4) — creates an isolated second checkout when a dev server must stay up on the current branch, or a refactor is risky enough that abandoning it should be `rm -rf`. Carries the two things people forget: a fresh worktree has no installed dependencies, and the test suite should be run *before* the first edit so a later failure is known to be yours.
- **`slashforge:parallel`** (Phase 5) — dispatches one agent per task with review between each. Deliberately not a port of superpowers' 28 KB version, which is a resumable ledger and workspace framework; SlashForge needs "independent tasks, fresh agent each, check the diff not the summary". Leads with the independence test, because most plans are not parallel and the honest default is sequential.
- **`slashforge:request-review`** (Phase 7) — gets *your own* work reviewed before it ships, with crafted context rather than your session history. Withholding your reasoning is the point: a reviewer given the justification reviews the justification.

  Three review-shaped names now exist and are deliberately distinct: `slashforge:request-review` for your own work, `slashforge:review-feedback` for comments you received, and the `/slashforge:review-pr` command for someone else's PR.

### Removed
- **The preflight.** With every discipline shipped, the Superpowers Check had nothing left to detect, so `forge-preflight.md` is gone and no command declares `preflight:` any more. That is one fewer guide file read on every single run.
- Installer support for clearing dropped guide files (`REMOVED_GUIDE_FILES`). Install overwrites what it ships but never cleared the guides directory, so without this an upgrade would leave `forge-preflight.md` sitting there being read by nothing.


## [4.2.0] - 2026-08-02

**The superpowers plugin is now optional.** SlashForge ships its own discipline skills under the `slashforge:` namespace it already owns — no plugin, no marketplace, no change to `npx slashforge`. Nothing stops, prompts, or warns about degraded mode any more.

### Added

- **`/slashforge:review-pr`** — reviews a pull request against *this* repo's standards (`CLAUDE.md`, `.claude/rules/`, and the conventions in the surrounding code) and posts line-level comments or an approval.

  With no argument it searches `review-requested:@me` — that is what "waiting on me" means on GitHub, whereas `assignee` is a different relationship and usually empty — and widens to assignee only if that comes back empty. `--assigned`, `--mine` and `--all` override the default for teams that route reviews by assignment, for self-review, or for the full picture. Under `--mine`, approve is withdrawn when the list is shown rather than at the gate, since GitHub refuses self-approval and that should not be a surprise after the work is done. A PR number skips discovery entirely.

  Drafts are skipped, one PR is reviewed without a menu, and no PRs means it says so — naming which query was empty so you know which flag to try.

  Before reading the diff it checks CI status, existing review comments so it does not repeat a point already made, and whether the PR is yours — GitHub refuses to let anyone approve their own pull request, so that option is withdrawn when it applies. Past roughly 1,500 changed lines it says a single pass cannot be thorough and states what it covered.

  **Nothing is posted without your explicit yes.** You see the verdict in chat, the full review in your browser, and then the exact text that will appear on GitHub, verbatim. `request-changes` blocks a merge and `comment` does not, so the command never picks between them for you — it recommends and asks. Findings and summary go up as a single review, so the PR gets one notification rather than a stream.

  A line comment can only anchor inside the diff; one outside makes GitHub reject the whole review with a 422. The command moves those findings into the summary body, says which moved, and retries.

  Findings are prose, so they contain quotes, backticks, newlines and backslashes as a matter of course. The documented payload assembly keeps prose in plain-text files and only puts anchors — paths, line numbers, sides — in JSON, letting `JSON.stringify` escape everything by construction. A test runs that assembly script out of the template itself against deliberately hostile text and asserts it round-trips byte for byte.

  The review is saved to `docs/slashforge/reviews/<date>-pr-<N>.html` and stays as a local record whether or not anything is posted.

- **SlashForge ships its own discipline skills** — `slashforge:brainstorm` (Phase 1), `slashforge:plan` (Phase 2), `slashforge:debug` and `slashforge:tdd` (Phase 5), `slashforge:verify` (Phase 6), and `slashforge:review-feedback` (Phase 9). Adapted from superpowers under MIT, © 2025 Jesse Vincent; the notice travels in each skill file, since skills install to `~/.claude/` detached from this repo.

  No plugin and no marketplace were needed: the `slashforge:` namespace comes from the `slashforge/` subdirectory under the commands dir, which SlashForge already owns. `slashforge:brainstorm` drops the visual companion entirely — roughly 62 KB of browser-server machinery the workflow never used.

- Installer support for skills (`SKILL_FILES`) and for a shell helper (`forge-open.sh`). Skills install into the namespace directory and are frontmatter-validated like commands — unlike assets, which have no frontmatter and are only checked for existence. Skills are deliberately kept out of `meta.json`'s `commands` and the `status` output, which continue to report the entry points a user actually types rather than every internal discipline.

### Changed

- **Every generated document now lives under `docs/slashforge/` and is HTML.** Investigation reports moved from `investigations/`, and the design spec and implementation plan from `.claude/specs/` and `.claude/plans/` — all now sit in `docs/slashforge/{investigations,specs,plans,reviews}/`. Nothing is moved for you; existing files stay where they are.

  Specs and plans changed from Markdown to HTML, built from the same shell as the reports, so every artefact renders identically and opens in a browser without a code editor. Plan steps use `☐`/`☑` list items rather than `- [ ]`; edit the character in place as steps complete. Deliberately not `<input type="checkbox">` — the shell carries no JavaScript, so that state would not survive a reload.

- **Specs, plans and reviews open in your browser when written**, the way investigation reports already did. All of them call a shipped helper, `forge-open.sh`, rather than each carrying its own copy of the platform detection — the same reasoning as the shared shell, and the same drift it prevents. Still best-effort: silent over SSH and on headless Linux, and it exits 0 in every case so it can never fail the run that produced the document.

- `forge-report-shell.html` is now the **document shell** rather than the report shell. Its `<title>` no longer hardcodes an `Investigation — ` prefix; the caller supplies the whole title, so a design spec is titled as one. A test asserts the shell stays document-agnostic.

- **The preflight no longer gates.** It was a blocking check that stopped every run, explained what you lose without superpowers, and offered to install it. It is now silent capability detection: it records what is available and adjusts which optional phases apply. No prompt, no warning, no "degraded mode" — because with the disciplines shipped, nothing is degraded. `install` no longer mentions the plugin at all; `status` reports it as a line item.

- **Two superpowers skills were deliberately not replaced, and their references removed instead.** `finishing-a-development-branch` presents a merge-or-PR-or-keep menu that contradicts Phase 8's opinionated flow, and `requesting-code-review` is mostly subagent dispatch where Phase 7 already carries a more specific checklist. Porting them would have made the workflow worse, not more independent.

- What superpowers still adds, when installed: `using-git-worktrees` (Phase 4 isolation), `subagent-driven-development` (Phase 5, genuinely parallel units), and `requesting-code-review` (Phase 7 reviewer dispatch). All three optional; all skipped cleanly when absent.

### Fixed

- **`/slashforge:code` no longer creates a `docs/superpowers/` directory in your repo.** superpowers' `brainstorming` and `writing-plans` skills default to writing their spec and plan under `docs/superpowers/` — a path SlashForge does not own and never asked for. SlashForge's own skills now write to `docs/slashforge/specs/` and `docs/slashforge/plans/` instead, and `docs/superpowers/` is gitignored as a backstop for a stale install. Existing directories are left alone.

## [4.1.2] - 2026-08-02

### Fixed
- **The investigation report's title is now HTML-escaped.** The splice step substituted the title marker raw, so a symptom containing `</title>` closed the element early and the remainder leaked into the document as markup — the title truncated at the injection point. Entity-shaped text was also silently decoded: a symptom reading `literal &amp; in symptom` rendered as `literal & in symptom`, and `&#65;` rendered as `A`.

  The title is plain text taken from a user-supplied symptom, so `&`, `<` and `>` are now escaped, `&` first. The body fragment is genuine HTML and is still spliced verbatim — the two markers are deliberately not treated alike, and the shell documents which is which.

  Introduced in v4.1.0 with the report shell. Cosmetic in practice, since it needed an angle-bracket sequence in the symptom to show up.

### Added
- Two tests covering the splice. They extract the command from `investigate.md` and execute it, rather than re-implementing it — a copy could drift from the template and still pass. One asserts the title round-trips through escaping and cannot break out of its element; the other asserts the body fragment is spliced verbatim, including `$&`-style sequences that function-form replacement protects.

## [4.1.1] - 2026-08-02

### Fixed
- **Malformed HTML closing tags in the `SUMMARY.html` template.** `templates/forge-graph-summary.md` carried 10 occurrences of `</slashforge:code>` where `</code>` belongs. An end tag with no matching open element is discarded by the HTML5 parser, so the `<code>` element never closed and swallowed everything after it — one ran for 67 lines. Anyone who ran `/slashforge:setup` and accepted the Graphify offer got a `graphify-out/SUMMARY.html` with large runs rendered as monospace code. Present in every release from v3.0.0 onward.

  Root cause: the v3.0.0 rename of `/code` to `/forge:code` was applied as a bare string substitution, and `</code>` contains the substring `/code`. Opening tags have no slash and were untouched, which is why only the closing half of each pair broke. v4.0.0 then rewrote them again into `</slashforge:code>`.
- The same corruption in `templates/slashforge/investigate.md` (2 occurrences) was fixed in v4.1.0 as incidental cleanup during the report-shell rewrite, but went unrecorded at the time. Noted here for the record.

### Added
- A regression test asserting that no template contains a namespaced HTML end tag (`</word:word>`). This damage landed twice across two renames without detection, because the existing template test only validated frontmatter. The check is prefix-agnostic, so it does not need updating at the next rename, and uses only Node builtins so it runs under the root CI's install-free `npm test`.

## [4.1.0] - 2026-08-02

### Changed
- **Investigation reports now land in `investigations/` at the repo root**, not `.claude/investigations/`. A dot-directory is hidden in Finder and most file explorers, so the reports were effectively unreachable without a code editor — which defeated the point of writing them as HTML. Existing reports under `.claude/investigations/` are left alone; nothing is moved or deleted.
- **`/slashforge:investigate` opens the finished report in your browser** instead of reprinting it into the chat. Uses `open` / `xdg-open` / `wslview` / `start` per platform, and skips silently over SSH or on a headless Linux box with no `$DISPLAY`. It is best-effort throughout — failing to open a browser never fails the investigation.
- **Chat gets a summary, not the document.** The old instruction allowed reprinting the entire report — including the CSS — into the terminal, where it rendered as a wall of raw HTML. Chat now receives the conclusion, the root cause, the path, and the hand-off line.
- The `/slashforge:investigate` hand-off names the report it just wrote, so the fix command can be pasted as-is rather than retyped from memory:

  ```
  Investigation complete → investigations/investigation-2026-08-02-1432.html
  Want me to fix this? Run /slashforge:code investigation-2026-08-02-1432.html
  ```

### Added
- **`/slashforge:code` accepts a requirements document** as its argument. If the argument resolves to a file it is read as the requirements source and the "what do you want to build?" question is skipped — the document already answered it. A bare filename resolves against `investigations/`; a full path works as given, so any spec or design doc is equally valid. A leading `@` or `#` is stripped, so a pasted mention still works.

  This is what makes an investigation survive into a fresh session: the root cause is carried by the file rather than by your memory of it. Every gate still applies — a report's "suggested next step" is a proposal, and Phase 3 still waits for your approval.
- **`forge-report-shell.html`**, installed alongside the guide files, holds the report's doctype, `<head>`, and entire `<style>` block. Each investigation now writes only its body fragment and splices it into the shell, so the CSS is never regenerated per run. Reports come out visually identical, restyling every future report is one edit to the shell, and roughly 800 tokens of boilerplate leave each run's output.

  Finished reports remain fully self-contained — the CSS is inlined into every file, so they open from disk, offline, with no dependency on the shell still existing.
- Installer support for non-markdown assets (`ASSET_FILES`), copied verbatim and exempt from frontmatter validation. A missing asset still refuses the install rather than producing a half-installed kit.

## [4.0.1] - 2026-08-01

### Added
- `homepage` field pointing at the documentation site. Without it npm falls back to `<repository>#readme`, so the package page linked to the GitHub README rather than the docs.

## [4.0.0] - 2026-08-01

### Changed
- **BREAKING:** the command namespace moved from `/forge:` to `/slashforge:`.

  | v3 | v4 |
  | --- | --- |
  | `/forge:setup` | `/slashforge:setup` |
  | `/forge:code` | `/slashforge:code` |
  | `/forge:code -quick` | `/slashforge:code -quick` |
  | `/forge:investigate` | `/slashforge:investigate` |

  `forge` is a common word and was liable to collide with other tools' commands — the exact problem namespacing was introduced to solve in v3.0.0. `slashforge` matches the package name.
- Command files now install into `~/.claude/commands/slashforge/` instead of `~/.claude/commands/forge/`.

### Added
- `uninstall` and `status` recognise the v3 `forge/` namespace alongside the v2 layout, so an upgrade can still be cleaned up rather than orphaned.
- Migration guide for v3 → v4 in the docs.

### Unchanged
- The three commands, the ten phases, every user gate, and the `-quick` mode all behave exactly as in v3.0.0. Guide filenames and the guides directory are untouched.

## [3.0.0] - 2026-07-31

### Changed
- **BREAKING:** commands are renamed and namespaced under `/forge:`.

  | v2 | v3 |
  | --- | --- |
  | `/setup-claude` | `/forge:setup` |
  | `/code` | `/forge:code` |
  | `/quick` | `/forge:code -quick` |
  | `/investigate` | `/forge:investigate` |

  `/setup-claude` was tied to a single vendor, which does not survive the planned Cursor and Codex support. The `forge/` namespace also stops `/code` colliding with commands users already have.
- **BREAKING:** `/quick` is no longer a separate command. It is now lean **mode** on `/forge:code`, selected with `-quick`. The two were never separate workflows — `/quick` was always a set of overrides on the same ten phases — so they are now one command and one override guide.
- **BREAKING:** guide files renamed `claude-setup-*.md` → `forge-*.md`, and the install directory moved from `~/.claude/setup/claude-setup/` to `~/.claude/setup/slashforge/`.
- Command files now install into `~/.claude/commands/forge/`, which is what produces the `/forge:` prefix.

### Added
- `forge-workflow-quick.md` — the lean-mode overrides, extracted from the old `quick.md`. Loaded only when `-quick` is passed, so full mode is unaffected by it.
- Install now reports any v2 files left on disk after an upgrade, rather than silently orphaning them. It does not delete them.
- `uninstall` and `status` recognise the v2 layout, so an upgraded install can still be cleaned up.

### Removed
- **BREAKING:** the `claude-setup-kit` binary alias, deprecated in v2.0.0.
- **BREAKING:** the `CLAUDE_SETUP_KIT_YES` env var, deprecated in v2.0.0. Use `SLASHFORGE_YES`.

## [2.0.0] - 2026-07-31

### Changed
- **BREAKING:** the package is now published as `slashforge` (previously `claude-setup-kit`). Install with `npx slashforge`. Renamed ahead of planned Cursor and Codex support, so the name is not tied to a single vendor.
- Repository moved to `github.com/rajdeepratan/SlashForge`; the old URL permanently redirects.
- Non-interactive mode is now enabled by `SLASHFORGE_YES=1`.
- Expanded npm keywords and GitHub topics for discoverability.

### Deprecated
- The `claude-setup-kit` npm package. Use `slashforge` instead.
- The `claude-setup-kit` bin alias and `CLAUDE_SETUP_KIT_YES=1` env var. Both still work so existing scripts and CI do not break, and are scheduled for removal in v3.0.0.

### Fixed
- Auto-release now publishes to npm. A release created by `GITHUB_TOKEN` does not trigger other workflows, so `publish.yml` never fired; `auto-release.yml` now dispatches it explicitly via `workflow_dispatch`.

## [1.5.0] - 2026-07-02

### Added
- Test suite (`node:test`) and a CI workflow running on push/PR across Node 18/20/22.
- Auto-release workflow: a version bump merged to `main` creates the matching tag + GitHub Release, which triggers publishing.
- npm provenance on publish, with a test gate before `npm publish`.
- `uninstall` subcommand to remove the kit's guides and commands.
- `--project` install mode: vendors guides + commands into a repo's `./.claude/` (repo-relative paths) so a cloned repo gets working commands with no global install.
- `.gitignore` and this changelog.

## [1.4.0] - 2026-06-28

### Changed
- `/setup-claude` restructured into five phases so all user decisions are batched up front; only Graphify's `CLAUDE.md` append runs last, preserving the "kit's CLAUDE.md first" ordering.

## [1.3.0] - 2026-05-16

### Added
- Self-contained `SUMMARY.html` synthesis and investigation findings as HTML.

## [1.2.1] - 2026-05-05

### Fixed
- Graphify offer no longer short-circuits when the CLI is already on `PATH`.

## [1.2.0] - 2026-05-01

### Added
- Preflight checks, `/quick` command, Graphify integration, graph-freshness check, and `.claude/` coverage detection.
