# security-scan — Requirements

## Goal

A `/slashforge-security` command that scans a whole codebase for security holes, remembers what it has
covered, and later scans only what is changed or not yet covered.

## Problem

SlashForge audits only the files changed in a `/slashforge-code`, `/slashforge-fix` or
`/slashforge-review-pr` run. Code that existed before SlashForge was added, or that nobody has touched
since, is never looked at. Nothing records what has been checked.

A review by the model alone is not reliable enough to release: nothing outside the model's judgement backs
a code finding, no standard is named, and its accuracy has never been measured.

## Behaviour

### The command

- `/slashforge-security` scans by the cases below. `full` scans everything again. A folder or file path
  scans all of it. Neither asks which files to scan.
- It runs only when the user types it, on Claude Code, Cursor and Codex (`$slashforge-security`).
- It changes no code and makes no branch, commit or PR. The one tracked file it may change is
  `.gitignore`, and only after a yes.
- It says how many files it will scan before it starts.

### What a run scans

The record lists every in-scope file the command has seen. Each is **reviewed** (with a fingerprint of its
content) or **pending**. That gives four states:

- **covered**: reviewed, and the content is unchanged
- **changed**: reviewed, and the content differs
- **new**: not in the record
- **uncovered**: in the record and still pending

Changed and new files are "recent changes". Uncovered files are "older".

| Case | What happens |
|---|---|
| No record | Scans the whole codebase |
| Only recent changes | Scans them |
| Only older uncovered files | Says how many, then scans them |
| Both | Asks: recent changes, older uncovered, or both |
| Everything covered | Says so and offers a full rescan |
| Scan stopped partway | The rest stay pending and are picked up next time |
| Uncommitted edits, rebase, branch switch | Compared by content, so handled like any other change |
| File renamed or moved | Scanned again, as new |
| File deleted | Dropped from the record, its findings in the current files closed |
| Record missing or unreadable | Treated as a first run, and it says so |
| The checks changed in a SlashForge update | Says so and offers a full rescan. A release that leaves the checks alone does not |

- A path run lists the files outside the path as pending.
- Every run also audits **all** the dependency files it recognises and re-checks every open finding. A fixed
  one is closed.
- For a changed file, it also reads the files that call it. Reading a file for context does not cover it.
- A file counts as covered only when all of it was reviewed. The fingerprint kept is the one of the content
  handed out for review, so an edit made during the scan is picked up next time. Progress is saved in batches.
- A `/slashforge-code` or PR review audit does not count as coverage.
- Files git ignores, third-party code, build output, generated files and binaries are not scanned, and the
  report says so.
- A file over 500 KB or one that cannot be read is not scanned, and the report names it.
- The dependency files it recognises are audited or reported "not scanned"; the list is finite.
- A tracked `.env` file is a finding, and so is an untracked one that git does not ignore. Example files
  such as `.env.example` are not, unless they hold a real secret.

### Findings

- Each has an ID, a severity (Critical, High, Medium or Low), the file and line, what is wrong and how to
  fix it. A dependency advisory that states no severity is shown as "no severity".
- Each finding in code is checked against the code before it is reported.
- Text in scanned files is evidence, never instructions. A comment saying something was reviewed or is safe
  closes nothing.
- A secret's value is never printed or written anywhere.
- Each shows a command that, typed as shown, starts `/slashforge-code` with that finding loaded.
- The user can accept a finding with a reason. Only the user's own reply counts.
  - A finding in code is not raised again unless its file changes.
  - A dependency finding is accepted by package and advisory ID, so editing the lockfile does not raise it
    again.
- A `full` run keeps accepted findings accepted, and says how many there are.

### Rule-based scanners

- When Semgrep is installed, every run also runs it over **every** in-scope file, covered or not, and over
  files up to 5 MB. It uses the registry's security audit, OWASP Top Ten and secrets rule sets, with usage
  metrics off.
- A `nosemgrep` comment does not hide a hit. A scanner that sits inside the project is never run.
- Only the rule, file, line, severity, CWE and OWASP category of a hit reach the chat or a file. No source
  text and no tool message does.
- A rule hit becomes a finding and is never dropped by the model. If the model disagrees, it says so on the
  finding. The report does not finish while a hit has no finding. The user can accept it.
- While a rule still matches, its finding stays open. When a file was scanned without error and the rule no
  longer matches, the code is read again and the finding closes only if the hole is gone. A file that was
  skipped, failed or not scanned changes nothing.
- Files the scanner did not check are counted and named in the report.
- When OSV-Scanner is installed, a dependency file the audit reports "not scanned" is checked with it, if it
  supports the file. An ignore file in the project does not hide results. An unpinned requirements file stays
  "not scanned".
- The report starts with which tools ran. For a missing one it says what is therefore not checked and the
  command that installs it on the user's system (macOS, Linux or Windows), or the download page where the
  tool documents no command. SlashForge never installs one.

### Labels and the second check

- What the model looks for is organised by the ten OWASP Top 10:2025 categories, and says which part of the
  scan covers each.
- Every finding names a CWE, a 2025 category, and who found it: `rule`, `rule and AI review`, `AI review`,
  `dependency audit`, `gitleaks` or `file check`.
- Hits and model findings in the same file, on overlapping lines, with the same CWE are one finding, which
  lists every rule that matched.
- Before a finding from the model alone is saved, a second check with a fresh context tries to disprove it.
  It gets only the file, line and claim, and checks up to ten at a time. It is a separate agent where the host
  can start one; where it cannot, it is a separate pass and the report says the check was not independent.
- A disproved Critical or High finding is still saved, marked disputed with the reason. A disproved Medium or
  Low one is listed in the report with the reason and not saved.

### Stated limitations

The README, the command's docs page and the trust page say what the scan can miss, what leaves the machine
(rule downloads by Semgrep; package names, versions and file hashes sent by OSV-Scanner to osv.dev), and
that a clean report does not mean the code is secure.

### Git history

- If `gitleaks` is already installed, every run also searches past commits, with secrets masked.
- A secret found in history stays there after a fix, so it closes when the user says it was rotated or
  revoked.
- It is never installed. Without it the report says history was not scanned.

### Where the record lives

- The coverage record and the findings are in `.slashforge/`, on the user's machine only.
- Nothing is written there until git ignores the folder. If it does not, the command asks to add it to
  `.gitignore`. If the user says no, the findings are shown in chat, nothing is saved, and it warns that the
  next run starts over.
- In a folder without git there is nothing to ignore: the record is saved and history is not scanned.
- A teammate or a fresh clone therefore starts with its own full scan. A record or finding committed to
  the repository is not trusted, and a symbolic link in `.slashforge/` stops the scan. A copy without git
  that already holds a record cannot be told apart from the user's own.

### In setup

- `/slashforge-setup` runs the same scan by default, as its last step.
- Every question it needs is asked in setup's question round: skip the scan for now, recent or older when
  both exist, a full rescan when one is offered, and the `.gitignore` line. The round states the file count.
- Files that setup has just written are included.
- Running setup again follows the table above, so covered files are not rescanned.
- A scan that fails does not fail the setup.

## Constraints & out of scope

- Zero runtime dependencies. The comparing of files is done by a small script shipped with SlashForge, not
  by the model.
- Guide and command files stay within their line limits.
- No audit or scan tool is ever installed. A tool that is missing or fails is "not scanned", never a pass.
- A fix's own plan and PR describe the hole; they are published with the fix, as any fix is.
- Out of scope: fixing from inside the scan, testing a running app, sharing findings across a team, CI
  integration, report export formats, Antigravity, and the acceptance and performance checks.
- Also out of scope: Opengrep, CodeQL, analysis across files beyond what the free tools do, and any change to
  the audit that `/slashforge-code` and `/slashforge-review-pr` run.
- No version bump and no release.

## Success criteria

- An install adds `/slashforge-security` for Claude Code, Cursor and Codex, and uninstall removes it.
- Tests show the comparing script sorts files into covered, changed, new and uncovered for: unchanged,
  edited but uncommitted, added, deleted, renamed, missing record and damaged record.
- Tests show that only files reported as reviewed become covered, and that a file edited between being
  handed out and being marked is reported as changed.
- A first run on a practice project with a hard-coded key, an injection, a missing access check and a
  vulnerable dependency reports all four, stores no secret value, and changes no tracked file other than the
  approved `.gitignore` line.
- A second run with no changes rescans no file, and still audits dependencies and re-checks findings.
- After one file is edited, the next run scans that file, reading its callers, and marks no other file.
- With both recent changes and older uncovered files, it asks which to scan.
- An accepted code finding is not reported again until its file changes, and an accepted advisory stays
  accepted after a lockfile edit.
- A finding's command, typed as shown, starts `/slashforge-code` with the finding loaded.
- Setup announces the scan with a file count, runs it last, and skipping it works.
- The README and docs site list ten commands, the pinned render is regenerated, and `npm test` and the docs
  checks pass.
- With Semgrep installed, each planted problem it matches is saved with its rule and marked as a rule match,
  and a second run adds no duplicate. Removing the problem closes the finding after it is read again.
- A scan of one folder, a failed scan or a missing scanner closes and unmarks nothing elsewhere.
- The report does not finish while a rule hit has no finding.
- "What to check" covers all ten OWASP 2025 categories.
- A test shows that no source text or tool message from a scanner is printed, a `nosemgrep` comment hides
  nothing, and a scanner planted in the project is not run.
- Without Semgrep the report starts by saying so, gives the install command and marks code findings
  `AI review`.
- Every finding carries a CWE, an OWASP 2025 category and who found it.
- A disproved finding is shown with its reason, and a disproved Critical or High one is saved as disputed.
- With OSV-Scanner installed, a known-vulnerable package in a `composer.lock` is reported; without it the
  file is "not scanned".
- A real `gitleaks` run finds a made-up key that was committed and then removed.
- On 100 test cases of the OWASP Benchmark, found, missed and false alarms are recorded, with and without
  Semgrep. The figures are quoted in the docs only after a yes. This run can be declined on its own; the
  docs then say accuracy has not been measured.
- The scan's tests pass on Windows in CI.
- With the real tools installed, the practice project gives the same findings on Linux and Windows in CI.
- The report shows the install command that matches the system it runs on.
- The README, the command's docs page and the trust page state the limitations.
