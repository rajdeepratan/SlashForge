# security-scan — Proof

Checked on `b1edf46`. Live runs used Claude Code headless, an install of this branch in a test home, and a
practice app with a made-up key, a SQL query built from a request value, an admin route with no check and
`lodash` 4.17.15. Cursor and Codex were checked by install and tests only, no run had `gitleaks` installed,
and nothing was run on Windows.

A 450 KB file that sorts first was also scanned live. The model read all of it, so no live run reached the
path for a file that cannot be finished. That path is proven by tests only.

| Criterion | Proof | Result | PR |
|---|---|---|---|
| An install adds `/slashforge-security` for Claude Code, Cursor and Codex, and uninstall removes it | install into an empty home put the command or skill, the guide and the script in place for all three; `uninstall --yes` left none of them | proven | #153 |
| The script sorts files into covered, changed, new and uncovered for unchanged, edited but uncommitted, added, deleted, renamed, missing and damaged record | `npm test` 391 of 391, including the sorting, deleted and renamed, and damaged record tests in `test/scan.test.js` | proven | #153 |
| Only files reported as reviewed become covered, and a file edited after being handed out is changed | same run: "files are marked by number" and "a file edited after it was handed out is not covered" | proven | #153 |
| A first run reports all four planted problems, stores no secret value and changes only the approved `.gitignore` line | first live run: all four reported; the key was found nowhere but the app's own config; `git status` showed only `.gitignore` | proven | #153 |
| A second run with no changes rescans no file, and still audits dependencies and re-checks findings | second live run: 0 scanned, 8 covered, both audit lines printed, the same 8 findings open | proven | #153 |
| After one file is edited, the next run scans that file, reading its callers, and marks no other file | live run after editing `src/users.js` and adding `src/export.js`: only those two scanned and marked; the session log shows `app.js`, the caller, was read | proven | #153 |
| With both recent changes and older uncovered files, it asks which to scan | 40-file project stopped after one batch, one file added: it asked recent (1), older (16) or both; "older" scanned 16 and left the new file | proven | #153 |
| An accepted code finding is not reported until its file changes, and an accepted advisory survives a lockfile edit | SEC-003 and SEC-004 accepted: left open by neither the next run nor `full`; editing `config.js` reopened SEC-003 and asked again; editing the lockfile left SEC-004 accepted | proven | #153 |
| A finding's command, typed as shown, starts `/slashforge-code` with the finding loaded | live run of the SEC-001 command: it read the finding, chose the full path and asked a design question | proven | #153 |
| Setup announces the scan with a file count, runs it last, and skipping it works | live setup stated the count and scanned 12 files after writing its own; a second run with "skip for now" scanned nothing and made no `.slashforge/`. Both headless runs were refused `.claude/` writes, so setup's other files were not produced | proven | #153 |
| The README and docs site list ten commands, the pinned render is regenerated, and `npm test` and the docs checks pass | `npm test` 391 of 391 including the render test; regenerating the fixture changed nothing; docs build and the five checks exit 0; docs tests 7 of 7 | proven | #153 |
