---
title: /slashforge-security
description: Scan your whole codebase for security holes, then only what changed or was never covered. It changes no code.
---

```
/slashforge-security
/slashforge-security full
/slashforge-security <folder or file>
```

:::note
Using Cursor or Codex? Pick your agent in the header and every command on this page
changes with it. See [Hosts](/slashforge/reference/cli#hosts) for what else differs.
:::

[`/slashforge-code`](/slashforge/commands/slashforge-code) and
[`/slashforge-review-pr`](/slashforge/commands/slashforge-review-pr) audit the files of one change.
This command looks at the code that is already there, and remembers what it has covered.

It runs only when you type it. It changes no code and makes no branch, commit or pull request.

## What a run scans

With no argument it decides from its record of earlier scans.

| Situation | What happens |
| --- | --- |
| First run | The whole codebase |
| Only changed or new files | Those files |
| Only files never covered | It says how many, then scans them |
| Both | It asks: recent changes, older uncovered files, or both |
| Everything covered | It says so and offers a full rescan |
| A scan stopped partway | The next run continues with what is left |
| A SlashForge update changed the checks | It offers a full rescan |

Files are compared by content, so uncommitted edits, a rebase or a branch switch need nothing from
you. `full` scans everything again, and a folder or file scans all of it. The number of files is
stated before it starts. A large codebase costs many tokens on its first run.

## What it checks

Two things look at your code: your agent, which reads each file, and Semgrep's rules when Semgrep is
installed. The agent works through the ten [OWASP Top 10:2025](https://owasp.org/Top10/2025/)
categories.

Every finding names its weakness ID (CWE), its OWASP category and who found it: `rule`,
`rule and AI review`, `AI review`, `dependency audit`, `gitleaks` or `file check`.

A finding that only the agent made is checked a second time, by a fresh agent where your host can start
one, which tries to disprove it. A Critical or High finding it disproves is still saved, marked as
disputed. A Medium or Low one is listed in the report with the reason. The agent cannot drop a rule
match, or call it fixed while the rule still matches. You can accept it.

| Severity | Meaning |
| --- | --- |
| Critical | Anyone can reach it, and it exposes a secret or data, or gives control |
| High | A signed-in user, or little effort, reaches it |
| Medium | It needs particular conditions |
| Low | Hardening |

For a changed file it also reads the code that calls it.

## The scanners

All three are free, and all are optional. SlashForge never installs one. The report starts by saying which
ran, and gives the command for a missing one.

| Tool | What it adds | macOS | Linux | Windows |
| --- | --- | --- | --- | --- |
| [Semgrep](https://semgrep.dev) | Rule matches in your code | `pipx install semgrep` | `pipx install semgrep` | `pipx install semgrep` (beta) |
| [OSV-Scanner](https://google.github.io/osv-scanner/) | Dependency files the usual audit tools cannot check | `brew install osv-scanner` | [download](https://github.com/google/osv-scanner/releases) | `winget install Google.OSVScanner` |
| [gitleaks](https://github.com/gitleaks/gitleaks) | Secrets in past commits | `brew install gitleaks` | [download](https://github.com/gitleaks/gitleaks/releases) | [download](https://github.com/gitleaks/gitleaks/releases) |

Semgrep runs with its security audit, OWASP Top Ten and secrets rule sets, with usage metrics off. It
ignores `nosemgrep` comments, and checks every file in scope on every run.

## Dependencies and git history

Every run audits **every dependency file it recognises**, because new advisories appear for packages you have not
touched. It uses your ecosystem's own audit tool, the same ones as the
[review audit](/slashforge/commands/slashforge-code), and reports every severity. A file those cannot
audit is given to OSV-Scanner if it reads that kind of file, such as `composer.lock`, `go.mod` or
`pom.xml`. A file neither could audit is reported as `not scanned`, and an unpinned requirements file
always is. Check the report's list against your project: a dependency
file the scan does not recognise gets no line.

**No audit runs inside your project.** The tool gets a temporary copy of the lockfile and, for npm, pnpm
and Yarn, a `package.json` cut down to its dependency lists. Settings in the project can run code during an
audit or hide advisories, so they stay behind: `.npmrc`, `.pnpmfile.cjs`, ignore lists and the rest. Your
own user settings still apply. `govulncheck` needs the source, so Go is checked by OSV-Scanner.

Binary, generated and third-party files are not scanned. A file over 500 KB or one that cannot be read
is not scanned either, and the report names it. A file the agent cannot read to the end is not counted as
covered: the report names it, and it is tried again after the other files.

If [gitleaks](https://github.com/gitleaks/gitleaks) is already installed, past commits are searched
too, with SlashForge's own settings: a `.gitleaks.toml`, `.gitleaksignore` or `gitleaks:allow` comment in
the project hides nothing. SlashForge never installs it; without it the report says history was not scanned. A secret
found in history stays there after you fix the code, so it closes when you say you have rotated it.

## Findings

Each finding has its own file and a command that starts the fix:

```
/slashforge-code .slashforge/security/findings/SEC-001.md
```

You can accept a finding with a reason. A finding in code stays accepted until its file changes. A
dependency finding stays accepted for that package and advisory. A secret's value is never printed
or saved.

A finding the second check disputes is listed apart in the report, with the reason. A rule finding whose
file the rules did not check in a run stays as it was.

## Where the record lives

The record and the findings are in `.slashforge/security/`, on your machine only, so unfixed holes
never reach git. A record that was committed to the repository is not trusted, and a symbolic link in
`.slashforge/` stops the scan, because either could hide files or write outside the project. A copy without git
that already holds a record cannot be told apart from your own, so delete `.slashforge/security/` in
code you did not scan yourself. If git does not ignore `.slashforge/`, the command asks to add that line to
`.gitignore`; if you say no, it shows the findings and saves nothing. A teammate or a fresh clone
starts with a full scan of their own. If `.slashforge/npm-audit.json` is committed, the dependency audit
is read without writing over it.

## In setup

[`/slashforge-setup`](/slashforge/commands/slashforge-setup) runs this scan as its last step. It
tells you the file count in its questions, and you can skip it for now.

## What it can miss

A clean report means no finding in what was scanned. **It does not mean the code is secure.**

- A registry or audit setting that exists only in the project is not used, so a private registry set up in
  the project's `.npmrc` is not asked.
- Accept a finding to quiet it: your project's own audit ignore lists are not read.
- Rules and the agent both miss things and raise false alarms. Two runs can differ, and rule sets change
  over time.
- Missing permission checks and business logic flaws depend mostly on the agent. Rules rarely catch them.
- Without Semgrep installed, findings in your code are the agent's review only.
- The free version of Semgrep looks mostly within one file, so a flaw spread over several can slip through.
- Files git ignores, third-party folders, build output and binaries are not scanned. A file over 500 KB is
  checked by rules only, up to 5 MB.
- The record of what was reviewed relies on the agent saying which files it read.
- A CWE or OWASP label says what a finding claims, not that it is true.
- A secret written in a file the agent reads enters your conversation with it, as with any task. It is
  never saved or printed by the scan, but rotate it.
- Nothing is run or attacked. It is not a penetration test.
- No accuracy figure is published.
- Semgrep 1.183 and later do not run on Intel Macs, and its Windows support is beta. The command has not
  been run live on Cursor or Codex.

It does not share findings across a team or run in CI.
