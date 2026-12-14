const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const evals = require('../scripts/evals.js');
const ROOT = path.join(__dirname, '..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-evals-'));

test('the eval task set is fixed and every task is well formed', () => {
  const tasks = evals.loadTasks();
  assert.deepEqual(tasks.map((t) => t.id), ['add-tests', 'fix-bug', 'full-feature', 'quick-change']);
  for (const t of tasks) {
    assert.ok(t.command.startsWith('/slashforge-'), `${t.id}: command`);
    assert.ok(t.prompt && t.checks.length, `${t.id}: prompt and checks`);
    assert.ok(fs.existsSync(path.join(t.dir, 'repo', 'package.json')), `${t.id}: fixture`);
    for (const c of t.checks) assert.ok(['command', 'file-exists', 'file-contains', 'file-lacks', 'metric-max'].includes(c.type), `${t.id}: ${c.type}`);
  }
});

test('evals are never shipped to users and add no runtime dependency', () => {
  const pkg = require('../package.json');
  assert.ok(!pkg.files.some((f) => /evals|scripts/.test(f)), 'evals/ and scripts/ stay out of the package');
  assert.equal(pkg.dependencies, undefined);
  const root = fs.readFileSync(path.join(ROOT, 'scripts', 'evals.js'), 'utf8');
  for (const m of root.matchAll(/require\('([^']+)'\)/g)) assert.ok(!m[1].startsWith('.') && !m[1].includes('/') && /^(fs|path|child_process)$/.test(m[1]), `non-builtin require: ${m[1]}`);
});

test('prepare builds a clean git sandbox and seeds the contract outside the commit', () => {
  const out = tmp();
  const task = evals.loadTasks().find((t) => t.id === 'fix-bug');
  const sandbox = evals.prepare(task, out);
  assert.ok(fs.existsSync(path.join(sandbox, 'src', 'pager.js')));
  assert.ok(fs.existsSync(path.join(sandbox, '.slashforge', 'latest_investigation.json')), 'seeded');
  const status = execFileSync('git', ['status', '--porcelain'], { cwd: sandbox, encoding: 'utf8' });
  assert.match(status, /\.slashforge/, 'seed is untracked run state, not part of the baseline');
  assert.throws(() => evals.prepare(task, out), /already exists/);
});

test('score passes a correct run, fails a wrong one, and reads checkpoint metrics', () => {
  const out = tmp();
  const task = evals.loadTasks().find((t) => t.id === 'fix-bug');
  const sandbox = evals.prepare(task, out);
  assert.equal(evals.score(task, sandbox).passed, false, 'untouched fixture does not pass');

  // Simulate a finished run: fix, regression test linked to the incident, resolution, checkpoint.
  fs.writeFileSync(path.join(sandbox, 'src', 'pager.js'),
    "function page(items, n, size) { return items.slice((n - 1) * size, (n - 1) * size + size); }\nmodule.exports = { page };\n");
  fs.appendFileSync(path.join(sandbox, 'spec', 'pager.spec.js'),
    "// Regression for docs/slashforge/active/pager-off-by-one/investigation.md\ntest('page 1 is the first page', () => { assert.deepEqual(page([1,2,3,4,5], 1, 2), [1, 2]); });\n");
  const inc = path.join(sandbox, 'docs', 'slashforge', 'active', 'pager-off-by-one');
  fs.mkdirSync(inc, { recursive: true });
  fs.writeFileSync(path.join(inc, 'investigation.md'), '# Investigation\n\n## Resolution\nTest added.\n');
  fs.writeFileSync(path.join(sandbox, '.slashforge', 'run_pager-off-by-one.ckpt.json'),
    JSON.stringify({ metrics: { verify_retries: 1, review_failures: 0, gate_rejections: { plan: 0 } } }));
  const r = evals.score(task, sandbox);
  assert.equal(r.passed, true, JSON.stringify(r.checks.filter((c) => !c.ok)));
  assert.equal(r.metrics.verify_retries, 1);

  fs.writeFileSync(path.join(sandbox, '.slashforge', 'run_pager-off-by-one.ckpt.json'), JSON.stringify({ metrics: { verify_retries: 5 } }));
  assert.equal(evals.score(task, sandbox).passed, false, 'verify_retries over budget fails the task');
});

test('a metric check fails when nothing was recorded rather than passing silently', () => {
  const out = tmp();
  const task = evals.loadTasks().find((t) => t.id === 'quick-change');
  const sandbox = evals.prepare(task, out);
  const c = evals.score(task, sandbox).checks.find((x) => x.name.includes('verify retries'));
  assert.equal(c.ok, false);
  assert.match(c.detail, /not recorded/);
});

test('compare flags a regression and exits non-zero from the CLI', () => {
  const mk = (version, passed) => ({ version, tasks: [{ id: 'fix-bug', passed, checks: passed ? [] : [{ name: 'suite passes', ok: false, detail: 'exit 1' }], metrics: { verify_retries: passed ? 0 : 3 } }] });
  const { text, regressions } = evals.compare(mk('5.3.1', true), mk('5.4.0', false));
  assert.equal(regressions, 1);
  assert.match(text, /REGRESSION/);
  assert.match(text, /verify_retries 0→3/);
  assert.equal(evals.compare(mk('a', false), mk('b', true)).regressions, 0);

  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(mk('5.3.1', true)));
  fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify(mk('5.4.0', false)));
  const r = spawnSync('node', [path.join(ROOT, 'scripts', 'evals.js'), 'compare', path.join(dir, 'a.json'), path.join(dir, 'b.json')], { encoding: 'utf8' });
  assert.equal(r.status, 1);
});

test('the fix-bug fixture really has the bug the contract describes', () => {
  const { page } = require('../evals/tasks/fix-bug/repo/src/pager.js');
  assert.notDeepEqual(page([1, 2, 3, 4, 5], 1, 2), [1, 2]);
});
