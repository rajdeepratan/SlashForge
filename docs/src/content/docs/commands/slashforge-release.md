---
title: /slashforge-release
description: Release what is merged with your repo's own deploy, health check and rollback commands, gated before deploy and before rollback.
---

```
/slashforge-release
/slashforge-release staging
```

:::note
Using Cursor or Codex? Pick your agent in the header and every command on this page
changes with it. See [Hosts](/slashforge/reference/cli#hosts) for what else differs.
:::

The step after merge. It runs the commands your repo already uses, checks the result, and
stops for you before anything touches a running system. SlashForge is not a deploy tool.

## Setup

The commands live in `docs/slashforge/architecture.md`:

```markdown
## Release
- Deploy: `npm run deploy`
- Health check: `curl -fsS https://example.com/health`
- Rollback: `npm run rollback`
```

Use `Deploy: on merge` when merging already deploys, and `Rollback: manual: <steps>` when
there is no command. Per environment, use `## Release (staging)`.
[`/slashforge-setup`](/slashforge/commands/slashforge-setup) asks for these. If any are
missing at release time, the command asks. It never guesses them.

## The flow

1. **Preflight.** The tree must be clean and the branch level with its remote.
2. **Gate.** It shows the commit and the exact commands, and waits for your yes.
3. **Deploy and check.** It runs the deploy, then the health check.
4. **On failure.** It saves a redacted log to `.slashforge/release_<sha>.log` and asks before
   running the rollback.

## When a release fails

Pass the log to [`/slashforge-investigate`](/slashforge/commands/slashforge-investigate), then
fix the root cause with [`/slashforge-fix`](/slashforge/commands/slashforge-fix):

```
/slashforge-investigate .slashforge/release_1a2b3c4.log
/slashforge-fix
```

It never edits application code, bumps versions, tags or merges.
