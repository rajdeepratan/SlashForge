# security-scan — Summary

**Shipped:** 2026-12-29 · **PR:** #153 · **SlashForge:** 5.4.0 (unreleased build of `main`)
**Command:** /slashforge-code

Added `/slashforge-security`, a scan of the whole codebase that later reads only what changed or was never
covered, and made `/slashforge-setup` run it. Testing and review covered each change before it, never the
code already there.

## Run metrics
| Metric | Value |
|---|---|
| Verify retries | 0 |
| Review failures | 3 |
| Gate rejections | plan 0 · branch 0 · pr 0 · cleanup 0 |

## Review findings
- files inside the scanned project were trusted as the scan's own state
- unusual inputs (large or unreadable files, git errors, a declined prompt) had no defined outcome
- work that could not be finished was remembered for one batch only, so it could keep the rest from being scanned

## Known limits at merge
- A `File:` line that is too long gives `none` instead of `badfile`.
- A folder named like a finding file makes `findings` fail.
- A quote in the project path skips the audits and the history search.
- A broken `.git` in a parent folder stops the scan with a message.
- Never run with a real `gitleaks`, live on Cursor or Codex, or on Windows.
