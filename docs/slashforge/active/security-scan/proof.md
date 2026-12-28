# security-scan — Proof

Live runs used Claude Code headless, an install of this branch in a test home, and a practice app with a
made-up key, a SQL query built from a request value, an admin route with no check and `lodash` 4.17.15.
Cursor and Codex were checked by install and tests only, and no run had `gitleaks` installed.

| Criterion | Proof | Result | PR |
|---|---|---|---|
| An install adds `/slashforge-security` for Claude Code, Cursor and Codex, and uninstall removes it | install into an empty home put the command or skill and the guides in place for all three; `uninstall --yes` left none of them | proven | |
| The script sorts files into covered, changed, new and uncovered for unchanged, edited but uncommitted, added, deleted, renamed, missing and damaged record | `node --test test/scan.test.js`: the sorting, deleted and renamed, and damaged record tests passed; `npm test` 363 of 363 | proven | |
| Only files reported as reviewed become covered, and a file edited after being handed out is changed | same run: "files are marked by number" and "a file edited after it was handed out is not covered" passed | proven | |
| A first run reports all four planted problems, stores no secret value and changes only the approved `.gitignore` line | first live run: all four reported; the key was not found under `.slashforge/`; `git status` showed only `.gitignore` | proven | |
| A second run with no changes rescans no file, and still audits dependencies and re-checks findings | second live run: record unchanged apart from the handed list, both audit lines printed, the same 8 findings open | proven | |
| After one file is edited, the next run scans that file, reading its callers, and marks no other file | live run after editing `src/users.js` and adding `src/export.js`: only those two scanned; the session log shows `app.js`, the caller, was read | proven | |
| With both recent changes and older uncovered files, it asks which to scan | 40-file project stopped after one batch, one file added: it asked recent (1), older (16) or both; "older" scanned 16 and left the new file | proven | |
| An accepted code finding is not reported until its file changes, and an accepted advisory survives a lockfile edit | SEC-003 and SEC-004 accepted: left out of the next run and of `full`; editing `config.js` reopened SEC-003 with its earlier reason; editing the lockfile left SEC-004 accepted | proven | |
| A finding's command, typed as shown, starts `/slashforge-code` with the finding loaded | live run of the SEC-001 command: it took the finding, chose the full path and asked a design question | proven | |
| Setup announces the scan with a file count, runs it last, and skipping it works | live setup: stated the count, scanned 12 files after writing its own; a second run with "skip for now" scanned nothing. Both headless runs were refused `.claude/` writes, so setup's other files were not produced | proven | |
| The README and docs site list ten commands, the pinned render is regenerated, and `npm test` and the docs checks pass | `npm test` 363 of 363 including the render test; docs build and the five checks exit 0; docs tests 7 of 7 | proven | |
