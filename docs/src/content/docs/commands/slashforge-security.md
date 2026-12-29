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

Secrets in code, injection, missing access checks, weak cryptography, unsafe deserialization,
unbounded loops and requests, personal data in logs, and unsafe defaults in config and CI. Each
finding is checked against the code and rated:

| Severity | Meaning |
| --- | --- |
| Critical | Anyone can reach it, and it exposes a secret or data, or gives control |
| High | A signed-in user, or little effort, reaches it |
| Medium | It needs particular conditions |
| Low | Hardening |

For a changed file it also reads the code that calls it.

## Dependencies and git history

Every run audits **every dependency file it recognises**, because new advisories appear for packages you have not
touched. It uses your ecosystem's own audit tool, the same ones as the
[review audit](/slashforge/commands/slashforge-code), and reports every severity. A file it could
not audit is reported as `not scanned`. Check the report's list against your project: a dependency
file the scan does not recognise gets no line.

Binary, generated and third-party files are not scanned. A file over 500 KB or one that cannot be read
is not scanned either, and the report names it. A file the agent cannot read to the end is not counted as
covered: the report names it, and it is tried again after the other files.

If [gitleaks](https://github.com/gitleaks/gitleaks) is already installed, past commits are searched
too. SlashForge never installs it; without it the report says history was not scanned. A secret
found in history stays there after you fix the code, so it closes when you say you have rotated it.

## Findings

Each finding has its own file and a command that starts the fix:

```
/slashforge-code .slashforge/security/findings/SEC-001.md
```

You can accept a finding with a reason. A finding in code stays accepted until its file changes. A
dependency finding stays accepted for that package and advisory. A secret's value is never printed
or saved.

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

## What it does not do

It does not test a running app, share findings across a team or run in CI. A clean report means no
finding in what was scanned. It does not mean the code is secure.
