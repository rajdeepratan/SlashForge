# security-scan — Plan

## Approach

Add a tenth command, `/slashforge-security`, with one new guide that both the command and `setup` follow.
A small shipped script owns the coverage record, so deciding what is covered never depends on the model.

## Global constraints

- Zero runtime dependencies; the script uses Node built-ins only and Node 24 or newer.
- Guides and commands are at most 200 rendered lines. `slashforge-workflow.md` is not touched.
- No audit or scan tool is installed. A missing or failed tool is "not scanned", never a pass.
- A secret's value is never printed or written.
- No version bump, no release. No em-dashes in README, docs or package description.

## Design

### Options considered

- **A script keeps the record (chosen).** Hashing and comparing are exact and testable; it is one more shipped file.
- **The model keeps the record.** No code, but hashing by hand is unreliable and cannot be tested.
- **Remember the last scanned commit and use `git diff`.** Simple, but it cannot say which files are still
  uncovered, and a rebase loses it.

For findings: **one file per finding (chosen)**, so the fix command is just a path that
`/slashforge-code` already accepts, over a single findings file, which would need new parsing in `code.md`.

### Decision

A new asset `slashforge-scan.cjs` plus a new guide `slashforge-workflow-scan.md`. The guide reuses the
dependency table in `slashforge-workflow-security.md` instead of copying it.

### Interfaces

`node slashforge-scan.cjs <command>`, run inside the project:

| Command | Does | Writes |
|---|---|---|
| `status [--path p] [--list]` | Reports the project root, record and checks state, counts, env and dependency files, and `auditTracked` | nothing |
| `take <recent\|older\|all> [--path p]` | Hands out the next batch (25 files or 150 KB), numbered, and notes each content hash. Files handed out and never marked wait in a queue behind the rest | record |
| `done <numbers\|all>` | Marks handed-out files reviewed with the noted hash | record |
| `reset [--path p]` | Marks files pending again, for `full` and path runs | record |
| `accept <id>` | Marks a finding accepted, with its file's current hash | finding |
| `findings` | Lists findings with what to do: `recheck`, `close` or `none` | nothing |
| `tmp` | Makes a temporary folder for tool reports, outside the project | temp folder |
| `history <report>` | Prints only where each `gitleaks` leak is, then deletes the report | deletes the report |

Files are marked by number so that a file name from the repo is never typed into a shell command.

Exit codes: 0 done, 2 bad call or git failed, 3 nothing written because `.slashforge/` is not ignored by git,
its state is committed, or it holds a symbolic link.

`/slashforge-security [full | <path>]`. Fix command shown per finding:
`/slashforge-code .slashforge/security/findings/SEC-001.md`.

### Data changes

All under `.slashforge/security/`, on the user's machine only.

```json
{ "version": 1, "checks": 1, "files": { "src/a.js": "<sha256>", "src/b.js": null }, "handed": [], "unfinished": [], "gone": [] }
```

`null` is pending. `unfinished` is the queue of files handed out and never marked, longest-waiting first.
`gone` lists deleted files the scan had seen. A finding in a file that cannot be reached is left as it is. A finding is `findings/SEC-001.md`:

```markdown
# SEC-001: <title>

- Severity: High
- Status: open
- Source: code
- File: src/users.js:42

## What is wrong

## How to fix
```

`Source` is `code`, `dependency` or `history`. A dependency finding adds `- Advisory: <package> <id>`.

## Files

Create:
- `templates/slashforge-scan.cjs`: the record.
- `templates/slashforge-workflow-scan.md`: the whole-codebase scan flow, and its part in setup.
- `templates/slashforge/security.md`: the command.
- `test/scan.test.js`, `test/fixtures/scan-checks-v1.md`: script behaviour, and the pinned check list.
- `docs/src/content/docs/commands/slashforge-security.md`: the docs page.

Modify:
- `bin/install.js`: register the three new templates, and add the command to the closing message.
- `test/adlc.test.js`: add the command to the list the model cannot start by itself.
- `templates/slashforge/setup.md`: a short section pointing to the guide.
- `test/install.test.js`: the hand-written command list.
- `README.md`, `CHANGELOG.md`, `CLAUDE.md`, `package.json` (description only).
- `docs/src/nav.ts`, `docs/src/pages/index.astro`, and the guide and reference pages that list commands.
- `.claude/rules/templates.md` (asset list), `docs/slashforge/{status,architecture}.md`.
- `test/fixtures/claude-render/`: regenerated, never hand-edited.

## Risks & edge cases

- **A model skips `done` or claims files it did not read.** `done` accepts only handed-out files; the guide
  requires reading each whole file first. The script cannot prove a file was read.
- **Large codebases cost many tokens.** The count is stated first, and progress is saved per batch.
- **A source folder named like build output** is skipped. The report lists every skipped folder.
- **`gitleaks`** is not installed here, so the history step is written from its README and cannot be run.
  Its exit code 1 means either leaks or an error, so the guide judges by the report file.
- **File names from the repo are untrusted.** Files are marked by number; the dependency audit commands
  quote their paths and skip any path containing a quote.
- **A `gitleaks` report can hold the secret.** It is written to a temporary folder and only `history` reads it.
  Whether `--redact` covers the report file is not documented.
- **npm advisories below High** are read from the audit JSON by the model, as the shipped helper omits them.

## Test strategy

- `test/scan.test.js` runs the script in temporary repositories, one test per behaviour.
- Existing install, line-limit, target-block and pinned-render tests cover the templates.
- Docs: build plus the five `check-docs-*` scripts.
- Live: a practice project with four planted issues, run headless with the test config folder, for the
  success criteria a unit test cannot show. `gitleaks` history stays `not proven` unless you install it.

# Part 2: rule-based scanners, labels and a second check

## Approach

The model stays the reviewer, but no longer the only source. The shipped script runs Semgrep and
OSV-Scanner itself when they are installed, and hands the model only safe fields. A new guide adds the
labels and a second check that tries to disprove the model's own findings.

## Global constraints

- Nothing is bundled or installed: no tool, no rules. `package.json` keeps no dependencies.
- A scanner's source text and messages are never printed or written (a message can quote a secret).
- A file name from the project never reaches a shell: the script passes arguments without one.
- `slashforge-workflow-scan.md` is at 183 lines, so the new flow gets its own guide.
- No version bump in this change.

## Design

### Options considered

- **The script runs the tools (chosen).** Fixed flags, safe output, testable with a stand-in program.
- **The model runs them and reads the reports.** No code, but flags can drift and a report can put a secret
  or an instruction from the repo into the conversation.
- **Ship our own rules.** Works with nothing installed, but it is a scanner we would have to maintain, and
  Semgrep's rules may not be redistributed.

Semgrep only, not Opengrep as well: one tool to test properly.

### Decision

A new asset `slashforge-scan-tools.cjs` runs and reads the tools; `slashforge-scan.cjs` stays the owner of
the record and findings and gains two commands. A new guide `slashforge-workflow-scan-tools.md` holds the
flow, the labels and the second check.

### Interfaces

| Command | Does | Writes |
|---|---|---|
| `status` | Also prints `semgrep` and `osvScanner`, true or false, beside `gitleaks` | nothing |
| `rules [--path p]` | Runs Semgrep on every in-scope file. Prints `{ ran, reason, version, scanned, notChecked, errors, hits }`, a hit being `{ rules, file, line, end, severity, cwe, fingerprints, finding }`, already merged by file, overlapping lines and CWE | `rules.json` |
| `deps <numbers>` | Runs OSV-Scanner on those entries of `status`'s `dependencyFiles`, counted from 1. Prints `[{ file, ran, reason, vulns: [{ package, version, id, severity }] }]` | nothing |
| `findings` | Also prints `foundBy`, `rules` and `matched`. An open finding with `matched: true` has action `matched` (leave it open); `false` gives `recheck` | nothing |
| `status` after a rule scan | Also prints `unsavedHits`: matched fingerprints no finding lists. The report waits until it is empty | nothing |

`rules` and `deps` also work when nothing may be saved, and then write nothing.

Semgrep is called as `semgrep scan --config p/security-audit --config p/owasp-top-ten --config p/secrets
--json --metrics=off --disable-nosem --disable-version-check --max-target-bytes=5000000 <files>`, from a
temporary folder, in groups of 200 files. Severity `ERROR` is High, `WARNING` Medium, `INFO` Low; other names
are kept. The second check may raise a severity, never lower it.

A tool is used only when `find()` returns it and its real path is outside the project.

`fingerprint` is the SHA-256 of rule, file, the matched lines without surrounding space, and which repeat of
those lines it is, so it survives a line moving.

### Data changes

A new file `rules.json`, apart from the coverage record so a first scan still looks like one, holds `{ "<file>": ["<fingerprint>"] }` for the files the latest `rules` run checked
without error, replaced on every run and deleted when the run fails or Semgrep is missing. A finding's
`matched` is true if its file lists one of its fingerprints, false if the file is listed without them, and
null if the file is not listed. A finding gains:

```markdown
- CWE: CWE-89
- OWASP: A05:2025 Injection
- Found by: rule and AI review
- Rule: <rule id>, <rule id>
- Fingerprint: <hex>, <hex>
```

`Rule` and `Fingerprint` only on a rule match. A disputed one adds a `## Disputed` section.

### Checklist, second check and labels

- "What to check" is rewritten under the ten 2025 categories, naming for each what covers it: the model, the
  rules, the dependency audit (mostly A03) or `gitleaks`. `CHECKS_VERSION` stays 1, which never shipped;
  `test/fixtures/scan-checks-v1.md` is updated with the new text.
- The 2025 category is chosen from the CWE or the category name, never from a code number: rules carry 2021
  codes, and A03 is Injection there but Supply Chain in 2025.
- Dependency findings are CWE-1395 under A03; a committed or leaked secret is CWE-798 under A07.
- Second check: on Claude Code a subagent, one for up to ten findings; on Cursor and Codex a separate agent if
  the host can start one, else a separate pass the report calls not independent.
- OSV-Scanner is given only: `composer.lock`, `poetry.lock`, `Pipfile.lock`, `uv.lock`, `pdm.lock`,
  `pylock.toml`, `gradle.lockfile`, `pom.xml`, `mix.lock`, `pubspec.lock`, `packages.lock.json`, `conan.lock`,
  `renv.lock`, `bun.lock`. Never an unpinned requirements file. `pom.xml` makes it look up what the listed
  packages pull in, over the network.

### Installing on each system

`status` prints `platform` (`darwin`, `linux` or `win32`), and the guide shows that column. The
commands are the ones each tool documents:

| Tool | macOS | Linux | Windows |
|---|---|---|---|
| Semgrep | `pipx install semgrep` | `pipx install semgrep` | `pipx install semgrep` (beta, Python 3.10+) |
| OSV-Scanner | `brew install osv-scanner` | releases page (Arch `pacman -S`, Alpine `apk add`) | `winget install Google.OSVScanner` |
| gitleaks | `brew install gitleaks` | releases page | releases page |

Semgrep 1.183 and later do not support Intel Macs. gitleaks now takes security fixes only.

A CI job run on demand installs pinned versions of the three tools on Ubuntu and Windows and scans the
practice project. It is not run on every push, because the rules are downloaded and may change.

## Files

Create: `templates/slashforge-scan-tools.cjs`, `templates/slashforge-workflow-scan-tools.md`,
`test/scan-tools.test.js`, `evals/security-score.js`, `docs/slashforge/active/security-scan/accuracy.md`.

Modify: `templates/slashforge-scan.cjs`, `templates/slashforge-workflow-scan.md`,
`templates/slashforge/security.md`, `bin/install.js`, `test/{scan,install}.test.js`,
`.github/workflows/ci.yml` (a `scan-windows` job), `.claude/rules/templates.md`, `README.md`,
`CHANGELOG.md`, `docs/src/content/docs/{commands/slashforge-security,guides/trust}.md`,
`docs/slashforge/architecture.md`, `test/fixtures/claude-render/` (regenerated).

## Risks & edge cases

- **Checked with the real tools** (Semgrep 1.190.0, OSV-Scanner 2.8.1, gitleaks 8.30.1, macOS):
  - The three rule sets load. Findings exit 0, a bad rule set exits 7.
  - Files named on the command line are scanned even under `test/` or `build/`, and a project's
    `.semgrepignore` does not hide them, so `rules` reports no `projectIgnore`.
  - A file that fails to parse exits 0, is listed in `paths.scanned` and has an entry in `errors`: a file
    with an error counts as not checked.
  - An empty `--config` file overrides a project's `osv-scanner.toml`. Severity is
    `groups[].max_severity` (a CVSS score) with `database_specific.severity` beside it; one finding per
    group. A path containing `:` needs a `:` prefix on `-L`.
  - Semgrep missed a planted SQL injection built by string joining.
- **No network or a registry error** means the rule scan did not run, and the report says so.
- **A large project** gives many hits. They are saved in full and listed by severity.
- **A second check can be talked round** by a comment in the code. A disproof must cite code, and disproved
  Critical and High findings are kept.
- **Windows** may fail existing scan tests. Fix those in the scan; report anything else before going on.
- **Token cost** rises with the second check and with the accuracy run.

## Test strategy

- `test/scan-tools.test.js` puts stand-in `semgrep` and `osv-scanner` programs on `PATH` (skipped on
  Windows, where the parsing tests still run).
- Real `semgrep`, `osv-scanner` and `gitleaks` on the practice project, headless.
- 100 OWASP Benchmark Java cases, the answer file kept out of the scanned folder, scored by script. Java
  only, no missing-permission cases, and public code the model may have seen, so the figures say nothing
  about the weakest area and probably flatter the rest.
- Not covered: live Cursor and Codex.

## Changes after the code review

Replaces what Part 1 and Part 2 say above where they differ.

- **Audits run on a copy.** `copy <numbers>` makes a folder outside the project with the lockfile and, for the
  JavaScript lockfiles, a `package.json` cut to its dependency lists. `govulncheck` needs source, so Go goes to
  OSV-Scanner. `deps` reads a copy too.
- **OSV-Scanner reads more files:** the npm, pnpm and Yarn lockfiles, `Cargo.lock`, `Gemfile.lock`, `go.mod` and
  pinned requirements files, as well as those listed above. The requirement ("if it supports the file")
  decides, not the earlier list.
- **`history` runs gitleaks itself** on the `.git` folder with its own settings. `tmp` is gone.
- **Rules run before old findings are settled.** A hit stays unsaved while only a settled finding lists it. A
  rule finding in a file no rule scan checked is `unchecked`, and nothing closes it. `rules.json` keeps checked
  and partly read files apart.
- **`take` names its batch** and `done <batch>` must match it.
- `findings` prints `disputed`, and the report lists those apart.
