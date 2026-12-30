---
name: /slashforge-security
description: Scan the whole codebase for security holes, then only what changed or was never covered. Audits dependencies, keeps findings on your machine, and changes no code.
disable-model-invocation: true
---

## What this command is

`/slashforge-security` looks for security holes across the codebase and remembers what it has covered. It
changes no code and makes no branch, commit or PR. For the files of one change, the workflow's own audit
still runs inside `/slashforge-code`.

## Workflow files

Read the following in full before doing anything:

- /HOME/.claude/setup/slashforge/slashforge-workflow-scan.md
- /HOME/.claude/setup/slashforge/slashforge-workflow-scan-tools.md

## Argument

Nothing, `full` to scan everything again, or a file or folder to scan all of it. A leading `@` or `#` is
not part of the path.
