# SlashForge — Status

The current state of the spec home. See `slashforge-spec-home.md` for the layout.

## Active

Nothing is in progress.

## Recently archived

- **security-scan** — `/slashforge-security`, a whole-codebase security scan, also run by setup. Merged
  2026-12-29 (PR #153). See `archive/security-scan/`.
- **review-rules** — a repeated review finding proposes a project rule (R8). Merged
  2026-12-23 (PR #149), released in 5.4.0. See `archive/review-rules/`.
- **release-withdraw** — `/slashforge-release withdraw <version>` records a pulled release. Merged
  2026-12-23 (PR #147), released in 5.4.0. See `archive/release-withdraw/`.
- **non-npm-audit** — every changed dependency file is passed, blocked or "not scanned". Merged
  2026-12-23 (PR #145), released in 5.4.0. See `archive/non-npm-audit/`.
- **enforced-gates** — opt-in hook so nothing is pushed, posted or released without a yes. Merged
  2026-12-23 (PR #143), released in 5.4.0. See `archive/enforced-gates/`.
- **release-version** — `/slashforge-release` creates a version and tag; the deploy flow is gone. Merged
  2026-12-23 (PR #141), released in 5.4.0. See `archive/release-version/`.
- **saved-proof** — each archived change records what proved every success criterion (R3). Merged
  2026-12-23 (PR #139), released in 5.4.0. See `archive/saved-proof/`.
- **risky-changes-full-path** — risky changes always take the full path (R5). Merged 2026-12-23 (PR #137),
  released in 5.4.0. See `archive/risky-changes-full-path/`.
- **adlc-gap-closure** — design record, `/slashforge-release`, maintain loop, run metrics and the
  untrusted-input rule. Merged 2026-12-23 (PR #129), released in 5.4.0. See `archive/adlc-gap-closure/`.
- **command-self-start** — the model cannot start fix, refactor, review-pr or release on Claude Code
  (#105). Merged 2026-12-23 (PR #129), released in 5.4.0. See `archive/command-self-start/`.
- **docs-how-it-works** — "How it works" and "Folder structure" pages and stale-docs fixes. Merged
  2026-12-23 (PR #129), released in 5.4.0. See `archive/docs-how-it-works/`.
- **docs-ux-polish** — closed the actionable findings from the 2026-10-13 docs-site
  UX audit: removed em-/en-dashes from the home page title, meta description, and
  marketing copy (token-cost ranges now read "N to M"); raised the mobile header
  controls (`.menu-toggle`, `.theme-btn`, `.search-btn`) to a 44px touch target at
  `<=900px`; restored a `:focus-visible` ring on the search-modal input; and added
  "opens in a new tab" aria-labels to the Steering Committee LinkedIn links.
  Merged 2026-11-13 (PR #125), docs-only (no release).
  See `archive/docs-ux-polish/`.
- **plan-mode-lede-excludes-cursor** — the plan-mode guide's title, lede and address now fit Cursor.
  Merged 2026-11-10 (PR #119), docs-only (no release). See `archive/plan-mode-lede-excludes-cursor/`.
- **steering-committee-section** — added a "Steering Committee" section to the
  docs home page (after "What it costs") listing two external reviewers (Madhur
  Ahuja, Stephane Pareilleux), each linking to their LinkedIn profile, plus a
  `.cells--pair` grid modifier so the two member tiles split the band width.
  Merged 2026-10-14 (PR #118), docs-only (no release).
  See `archive/steering-committee-section/`.
- **slashless-url-404-on-vercel** — the slashless rewrite's `build.format: 'file'`
  output 404'd on Vercel because Clean URLs were off; added `docs/vercel.json`
  (`cleanUrls: true`, no `trailingSlash` — it looped the landing), guarded by
  `test/docs-serving.test.js`. Investigated and fixed via `/slashforge-investigate`
  → `/slashforge-fix`. Merged 2026-10-13 (PR #116), docs-only (no release).
  See `archive/slashless-url-404-on-vercel/`.
- **fix-command-lists-stop-at-six** — fixed the hand-maintained command
  enumerations that still stopped at six/four (install closing message, the
  `install.js` "four commands" comment, the landing-page cost tiles), guarded by
  a regression test. Closes issue #106. Merged 2026-10-09 (PR #111), released in
  5.3.1. See `archive/fix-command-lists-stop-at-six/`.
- **markdown-reports** — `/slashforge-investigate` and `/slashforge-review-pr`
  now write Markdown reports named the spec-driven way
  (`active/<issue-slug>/investigation.md`, `reviews/pr-<N>-<title-slug>.md`); the
  HTML report-shell/splice/open assets are retired. Merged 2026-10-09 (PR #108),
  released in 5.3.0. See `archive/markdown-reports/`.
- **feedback-conflict-lifecycle** — the Phase 8/10 merge-not-rebase conflict
  ladder (`slashforge-workflow-conflicts.md`) and resume-driven ingestion of PR
  request-changes (Phase 9, via `/slashforge-resume` + `gh`). Merged 2026-10-09
  (PR #107), released in 5.3.0. See `archive/feedback-conflict-lifecycle/`.
- **light-gears** — `/slashforge-test` and `/slashforge-refactor`, two
  lightweight standalone commands, bringing the shipped set to eight. Merged
  2026-10-09 (PR #101), released in 5.2.0. See `archive/light-gears/`.
- **retry-abort-baseline** — Phase 6 `abort` now rolls back the whole
  implementation attempt (Finding A). Merged 2026-10-08 (PR #98), released in
  5.1.1. See `archive/retry-abort-baseline/`.
- **workflow-resilience** — `/slashforge-fix`, the Phase 6 retry loop, the
  dual-track security audit, the Phase 8 documentation sweep, and
  `/slashforge-resume`. Merged 2026-10-08 (PR #96), released in 5.1.0.
  See `archive/workflow-resilience/`.
- **sdd-lifecycle** — Spec-Driven Development spec home + propose→apply→archive
  lifecycle folded into `/slashforge-code`. Merged 2026-10-08 (PR #93).
  See `archive/sdd-lifecycle/`.

## To discuss later

- **Acceptance, performance and load checks**: next.
- **Antigravity CLI as a host**: after that. Observed on `agy` 1.6.4: it reads `~/.agents/skills`, keeps a
  `disable-model-invocation` skill out of the model's list and runs it when typed. Needs its own guide folder
  and target blocks; its hook contract differs, so the gate is a separate change.
- **`/slashforge-deploy`**: deploy was taken out of `/slashforge-release`; a separate command was put off.
- **Area specs (R9)**: `specs/<area>.md` describing present behaviour. Deferred: largest change, least proven need.
- **Eval baselines (R10)**: a committed baseline per version with a cost figure and more tasks. Not started.
