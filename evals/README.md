# SlashForge evals

A small, fixed set of tasks for comparing two SlashForge versions on the same work. Run it by hand
before a release. It lives in this repo only — `package.json` ships `bin/` and `templates/`, never
`evals/` or `scripts/`.

SlashForge cannot drive a coding agent deterministically, so the **agent run is manual**. What is
deterministic is the fixture each run starts from and how it is scored.

## Tasks

| Task | Command | What it exercises |
|---|---|---|
| `quick-change` | `/slashforge-code -quick` | lean path: a plan with no Design section |
| `full-feature` | `/slashforge-code` | full path: Design section, approved at the Phase 3 gate |
| `fix-bug` | `/slashforge-fix` | contract ingestion, regression test, incident linked back |
| `add-tests` | `/slashforge-test` | coverage added, production code untouched |

Each task is `evals/tasks/<id>/task.json` (command, prompt, checks) plus a small `repo/` fixture.
Checks are `command` (exit 0), `file-exists`, `file-contains`, `file-lacks` (one `*` segment per glob
level, no `**`) and `metric-max`, which reads the run counters from the sandbox's last checkpoint
(`.slashforge/run_*.ckpt.json` → `metrics`; defined in `templates/slashforge-workflow-evals.md`).

## Running

```bash
# 1. Build a fresh sandbox per task (git repo, one baseline commit).
node scripts/evals.js prepare all --out /tmp/evals-5.4.0

# 2. In each sandbox: install the SlashForge version under test, open your agent, run the printed
#    command with the printed prompt, and take the run to the end of Phase 8 (open the PR if you can;
#    stop at the Phase 8 gate otherwise). Answer gates as a normal user would.

# 3. Score the sandboxes.
node scripts/evals.js score /tmp/evals-5.4.0 --version 5.4.0 --out /tmp/5.4.0.json

# 4. Repeat 1–3 for the previous version, then compare.
node scripts/evals.js compare /tmp/5.3.1.json /tmp/5.4.0.json
```

`compare` prints pass/fail per task and the change in verify retries and review failures, and exits
`1` if any task that passed on the first version fails on the second.

Use the same agent, model and answers for both versions, or the comparison measures those instead.
