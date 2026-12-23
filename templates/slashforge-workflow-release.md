---
name: SlashForge Workflow — Release Flow
description: The gated release flow used by /slashforge-release — preflight, an explicit-yes deploy gate, the repo's own deploy and health-check commands, a second explicit-yes gate before any rollback, and a hand-off to /slashforge-investigate when a release fails.
---

# Release Flow

Loaded by `/slashforge-release` only. It is not a phase of `slashforge-workflow.md`: a release often
bundles several merged changes, so it starts from the base branch, not from a change.

> **SlashForge is not a deploy tool.** It runs the repo's *own* deploy, health-check and rollback
> commands, exactly as recorded, and only after the user says yes. It never writes, adapts or
> guesses a deploy command, and it never talks to a hosting provider itself.

## The two gates

| Gate | Asked | Runs only on |
|---|---|---|
| **Deploy** | before the deploy command | the user replying `yes` |
| **Rollback** | after a failed health check, before the rollback command | the user replying `yes` |

- Show the **exact command** and what it will ship in the question itself. Wait for the answer.
- Only an explicit `yes` to *that* question counts. Anything else — no, silence, a question, "go
  ahead" said earlier, approval of a plan or PR, a `--yes` flag — is a no. A yes to the deploy gate
  never carries over to the rollback gate: a failed health check always gates **again**.
- The commands are invoked by the user typing `/slashforge-release`. They never auto-start.
<!--target:claude-->
  The command is installed with `disable-model-invocation: true`, so Claude Code does not start it on its own.
<!--/target-->
<!--target:cursor-->
  The skill is installed with `disable-model-invocation: true`, so Cursor does not start it on its own.
<!--/target-->
<!--target:codex-->
  The skill ships with `allow_implicit_invocation: false`, so Codex does not start it on its own.
<!--/target-->

## R1 — Preflight (read-only)

1. **Pick the section** in `docs/slashforge/architecture.md`. No argument → `## Release`. An argument
   names an environment → `## Release (<environment>)`. No section with exactly that name → stop and
   list the recorded ones. **Never fall back to `## Release`** or to another environment: a typo must
   not deploy to production. Deploy, Health check and Rollback all come from that one section.
   - Missing section or no Deploy command → stop: *"No release commands are recorded. Run
     `/slashforge-setup` (Update) or tell me the commands and I will record them in
     `architecture.md` for you to review."* Never infer a command from the repo.
   - Deploy `none` → there is nothing to run; say so and stop.
   - Deploy `on merge` → merging already deploys. It is **not a command**: never execute it.
2. **State of the tree:** on the base branch, working tree clean, in sync with the remote
   (`git fetch`, then compare). If not, stop and say which — never switch branches or pull on the
   user's behalf here.
3. **What ships:** the label is the tag on `HEAD` (`git describe --tags --exact-match`), else the short
   SHA. List the commits since the previous tag (`git describe --tags --abbrev=0 HEAD^`; no tag → the
   last 20 commits) with `git log <tag>..HEAD --oneline`.
4. **Evidence it is releasable:** run the repo's test command (from the repo's agent
   instructions file or `architecture.md`) and report the result. If `gh` is authenticated, also report the CI state of
   `HEAD` (`gh run list --commit <sha> --json status,conclusion,name`). Red or pending is shown at the
   gate, never hidden — but it is the user's call, not yours.

## R2 — Deploy gate

Name the environment in the question (`default` when there was no argument). Ask: **"Release `<label>`
to `<environment>` (N commits, tests <pass|fail>, CI <state>) by running `<deploy command>`?
Reply `yes` to run it."**

For `on merge`, ask instead: **"Has the deploy of `<sha>` to `<environment>` finished? Reply `yes`
to run the health check."**

Not yes → stop, change nothing and write no record, so an earlier failure record survives. If the user
says the `on merge` deploy **failed**, the outcome is `deploy_failed`: go to R6.

## R3 — Deploy

For `on merge`, run nothing and go to R4. Otherwise run the recorded deploy command **verbatim**, from the repo root. Do not add flags, retry, or run it
twice. Keep the exit code and the last ~40 lines of output.

- **Non-zero exit** → outcome `deploy_failed`. Skip to R6 (record + hand-off). Do not run the health
  check against a deploy that did not finish, and do not roll back on your own: go to R5's gate only
  if the user asks for a rollback, otherwise stop.

## R4 — Health check

Run the recorded health-check command verbatim; keep its exit code and output tail.

- **Exit 0** → outcome `healthy`. Report it and go to R6.
- **Non-zero** → outcome `health_failed`. Go to R5.
- **Health check is `none`** → you cannot tell. Say so and ask the user for the verdict; record
  `healthy` or `health_failed` as they answer. Never assume healthy.

## R5 — Rollback gate (only after a failed health check or a failed deploy the user wants undone)

Ask again, fresh: **"The release `<label>` to `<environment>` failed: `<one-line reason>`. Roll back by running
`<rollback command>`? Reply `yes` to run it."**

- Not yes, or Rollback is `none` → do not run anything. Outcome stays `health_failed` /
  `deploy_failed`; go to R6.
- `yes` → run the rollback command verbatim, then re-run the health check. Healthy →
  `rolled_back`. Still failing, or the rollback itself exits non-zero → `rollback_failed`: stop and
  hand the user the raw output. Never run the rollback twice.

## R6 — Record and hand off

Write `.slashforge/latest_release.json`, or `latest_release.<environment>.json` for a named environment
(so a staging run never overwrites a production failure), atomically (temp file, then `mv`; `.slashforge/` is
gitignored). Replace anything in an output tail that looks like a token, key or password with
`[REDACTED]` first.

```json
{
  "run_id": "release-<yyyymmdd-hhmm>",
  "version": "<label>",
  "environment": "default | <environment>",
  "commit": "<sha>",
  "previous": "<last tag or sha, or empty>",
  "released_at": "<ISO-8601>",
  "deploy": { "command": "...", "exit_code": 0, "output_tail": "..." },
  "health_check": { "command": "...", "exit_code": 1, "output_tail": "..." },
  "rollback": { "command": "...", "ran": false, "exit_code": null, "output_tail": "" },
  "outcome": "healthy | health_failed | deploy_failed | rolled_back | rollback_failed"
}
```

For `on merge`, `deploy.command` is `on merge` and `deploy.exit_code` is `null`.

Report the outcome in one line. If it is anything but `healthy`, hand off:
*"Release `<label>` ended `<outcome>`. Run `/slashforge-investigate release` (add the
environment name if you gave one) to investigate with the captured logs, so you do not need to retype
anything."* `/slashforge-investigate` then feeds `/slashforge-fix`; the fix reaches `main` through
the normal flow and ships with the next `/slashforge-release`.

## What this flow never does

- Run a deploy or rollback without an explicit `yes` to that command's own gate.
- Edit, wrap or re-order the recorded commands, or run any command not recorded in `## Release`.
- Bump a version, tag, publish a package, or push — those belong to the repo's own release process.
- Run a daemon or poll a monitor. One run, one release.
