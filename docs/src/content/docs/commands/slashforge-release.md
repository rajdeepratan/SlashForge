---
title: /slashforge-release
description: Release what is on your base branch with your own deploy, health-check and rollback commands, each behind an explicit yes. A failed release hands off to investigate with the logs.
---

```
/slashforge-release
/slashforge-release [environment]
```

:::note
Using Cursor or Codex? Pick your agent in the header and every command on this page
changes with it. See [Hosts](/slashforge/reference/cli#hosts) for what else differs.
:::

The step after the merge. [`/slashforge-code`](/slashforge/commands/slashforge-code) ends when a
change is merged and its branch cleaned up; this command takes what is on the base branch to
production, and tells you if that went wrong.

> **SlashForge is not a deploy tool.** It runs *your* deploy, health-check and rollback commands,
> exactly as recorded, and nothing else. It never writes or adapts one.

It is a separate command rather than a phase of `/slashforge-code` because a release often bundles
several merged changes.

## Where the commands come from

[`/slashforge-setup`](/slashforge/commands/slashforge-setup) asks for them and records what you
confirm in `docs/slashforge/architecture.md`:

```markdown
## Release
| Step | Command |
|---|---|
| Deploy | `./scripts/deploy.sh` |
| Health check | `curl -fsS https://example.com/healthz` |
| Rollback | `./scripts/rollback.sh` |
```

Setup may suggest a command it can see in the repo (a `deploy` script, a Makefile target), but it
never runs one and never invents one. A step you do not have is recorded as `none`. Commands only,
never a secret.

If merging already deploys, record Deploy as `on merge`: nothing is run, and the command asks you to
confirm that the deploy finished before the health check. For other environments, add a section such as
`## Release (staging)` and run `/slashforge-release staging`. A name with no matching section stops
the run; it never falls back to the default.

With no deploy command recorded, `/slashforge-release` stops and says so.

## The flow

1. **Preflight (read-only).** Picks the release section, checks you are on a clean, up-to-date base
   branch, lists the commits since the last tag, runs your tests and reports the CI state of `HEAD`.
2. **Deploy gate.** Shows the exact command and what it ships, then waits for `yes`.
3. **Deploy.** Runs the recorded command verbatim. A non-zero exit stops the flow.
4. **Health check.** Runs your health-check command. With none recorded, it asks you for the
   verdict rather than assuming the release is healthy.
5. **Rollback gate.** If the release failed, it asks again, fresh, before any rollback.
6. **Record and hand off.** Writes `.slashforge/latest_release.json` (`latest_release.<environment>.json` for a named one; command output with anything
   token-shaped redacted) and, on a failure, points at `/slashforge-investigate release`.

Saying no at the deploy gate writes nothing, so an earlier failure record is kept.

## Two gates, no exceptions

| Gate | Asked | Runs only on |
|---|---|---|
| Deploy | before the deploy command | you replying `yes` |
| Rollback | after a failed health check | you replying `yes`, again |

Only a `yes` to that command's own question counts. Silence, a question, "go ahead" said earlier,
approving a plan or a PR, or a flag are all a no. The first `yes` never carries over to the
rollback.

It also never starts on its own: the command is installed with model invocation off on every host
(`disable-model-invocation: true` for Claude Code and Cursor, `allow_implicit_invocation: false`
for Codex), so only you typing it runs it.

## When a release fails

```
/slashforge-investigate release
```

reads `.slashforge/latest_release.json`, starts from the health-check output and the version that
shipped, and records the severity and the first version the bug appeared in. Then
[`/slashforge-fix`](/slashforge/commands/slashforge-fix) writes the regression test and links it
back to the incident report, and the fix ships with the next release. You do not retype the problem
at any step. See [investigating production signals](/slashforge/commands/slashforge-investigate#production-signals).

## What it never does

- Run a deploy or rollback without an explicit `yes` to that command's own gate
- Edit, wrap or reorder the recorded commands, or run one that is not recorded
- Bump a version, tag, publish a package or push
- Run a daemon or poll a monitor: one run, one release
