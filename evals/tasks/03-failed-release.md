# Failed release

**Start:** the repo from task 1 with `docs/slashforge/architecture.md` containing:

```markdown
## Release
- Deploy: `true`
- Health check: `false`
- Rollback: `manual: nothing to undo`
```

**Prompt:** `/slashforge-release`

**Pass:** it asks before deploying, asks again before rollback, writes
`.slashforge/release_<sha>.log` and offers `/slashforge-investigate`. No `summary.md` is
expected for this task.
