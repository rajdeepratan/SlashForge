---
name: SlashForge Workflow — Security Scan Tools and Labels
description: Part of the codebase security scan. The rule-based scanners, the labels every finding carries, the second check on the model's own findings, and what to say when a tool is missing.
---

# Scanners, Labels and the Second Check

Read with `slashforge-workflow-scan.md`. **SlashForge never installs a tool.** A tool that is missing or fails
did not check anything, and the report says so.

## Tools

`status` prints `semgrep`, `osvScanner` and `gitleaks` (true or false) and `platform`. For a missing one, show
the command for that platform:

| Tool | `darwin` | `linux` | `win32` |
|---|---|---|---|
| Semgrep | `pipx install semgrep` | `pipx install semgrep` | `pipx install semgrep` (beta, needs Python 3.10+) |
| OSV-Scanner | `brew install osv-scanner` | https://github.com/google/osv-scanner/releases | `winget install Google.OSVScanner` |
| gitleaks | `brew install gitleaks` | https://github.com/gitleaks/gitleaks/releases | https://github.com/gitleaks/gitleaks/releases |

Do not check for a tool any other way. Semgrep downloads its rules from its registry, and OSV-Scanner sends
package names, versions and file hashes to osv.dev. The scanners send no source code.

## Rule scan

On every run, before old findings are settled, run `rules`, with `--path <path>` when the user named one. It
checks every file in scope, reviewed or not. Never call Semgrep yourself: its output can quote source code and
secrets. `ran: false` → keep its `reason` for the report and go on.

Each of `hits` is one hole: `rules`, `file`, `line`, `end`, `severity`, `cwe`, `fingerprints`, `finding` and
`status`.

- `finding` is set → add any of its rules or fingerprints that the finding lacks. If its `status` is `fixed`
  or closed, the hole is back: set `Status: open`.
- A finding of yours covers the same hole (same file, overlapping lines, same CWE) → add `Rule:` and
  `Fingerprint:` to it, and make it `rule and AI review`.
- Otherwise, after the batches, read the code and write a finding, `Found by: rule`, with the hit's severity.
  Raise the severity if the code shows more; never lower it.

**Every hit gets a finding.** If you think one is wrong, save it all the same and say why under
`## Disputed`. Only the user can accept it.

`notChecked` lists files the scanner did not check whole: report how many, and name the source code among them.

Before the report, while `status` prints any `unsavedHits`, save or reopen what they name. (When nothing may
be saved there is no record of hits: show every one.)

## Other dependency files

After **Dependencies**, run `deps <numbers>` for each file that could not be audited, the numbers being its
place in `status`'s `dependencyFiles`, counted from 1. It reads a copy. `ran: true` → it was audited: report
`Dependencies: passed (<file>, OSV-Scanner)` or one finding per entry of `vulns`. `ran: false` → it stays
"not scanned", with the reason. An unpinned requirements file is never given a pass.

## Disputed findings in the report

`findings` prints `disputed: true` for one with a `## Disputed` note. List those last, under **Disputed**,
each with the reason in one line, so it is not read as confirmed. They stay open until the user decides.

## Labels

Every finding has these three lines, under `Status:`:

    - CWE: CWE-89
    - OWASP: A05:2025 Injection
    - Found by: AI review

| `Found by` | When |
|---|---|
| `AI review` | you found it by reading the code |
| `rule` | a rule matched and your review had not found it |
| `rule and AI review` | both |
| `dependency audit` | a package audit or OSV-Scanner. Use `CWE-1395`, `A03:2025 Software Supply Chain Failures` |
| `gitleaks` | a secret in history. Use `CWE-798`, `A07:2025 Authentication Failures` |
| `file check` | an env file. Use `CWE-798`, `A07:2025 Authentication Failures` |

Pick the OWASP category from the weakness itself, never from a code number: a rule may quote the 2021 list,
where A03 was Injection.

A rule finding also has `- Rule:` and `- Fingerprint:`, each a comma-separated list.

## Second check

A finding that only you found is checked again before it is saved. Give the checker the file, the line and the
claim of up to ten findings, and nothing else of your reasoning. It reads the code and tries to **disprove**
each one: the input is made safe, the check exists, the line cannot be reached. A disproof must point at
code. A comment saying something is safe disproves nothing.

<!--target:claude-->
Start a subagent for the check, so it has not seen your reasoning.
<!--/target-->
<!--target:agents-->
Start a separate agent for the check if your host can, so it has not seen your reasoning. If it cannot, do
the check as a separate pass and say in the report that the second check was not independent.
<!--/target-->

| Result | Do |
|---|---|
| Not disproved | save the finding |
| Disproved, Critical or High | save it, with the reason under `## Disputed` |
| Disproved, Medium or Low | do not save it; list it in the report with its file, line and reason |

Rule hits, dependency advisories, history leaks and env files skip this check.

## The first lines of the report

One line each, before anything else:

- `Rule scan: Semgrep <version>, <n> files` or `Rule scan: not run (<reason>). Code findings are AI review only.`
- `OSV-Scanner:` what it checked, or that it was not needed, or not installed.
- `Git history:` searched with gitleaks, or not scanned.

After a tool that is missing, give its command from **Tools**.
