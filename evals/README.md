# Evals

A small fixed task set for comparing SlashForge versions. Run by hand before a release. Not
published to npm: `package.json` ships only `bin/` and `templates/`.

## How to run

1. Install the version under test: `node bin/install.js`.
2. Make a fresh repo for each task, outside this one, as the task's **Start** section says.
3. Run the task's prompt with the same host and model for every version compared.
4. Answer gates with `yes` unless the task says otherwise, and merge so Phase 10 writes
   `summary.md`.
5. Keep each repo's `docs/slashforge/archive/*/summary.md` under `results/<version>/<task>.md`
   (gitignored).

Then compare:

```bash
node evals/compare.js evals/results/<old> evals/results/<new>
```

Lower counts are better. One run per task is a smoke signal, not a benchmark: agent output
varies, so repeat before drawing a conclusion. Also check each task's **Pass** line by hand.
