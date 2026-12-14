#!/usr/bin/env node
'use strict';

// SlashForge's own eval harness — a small fixed task set (evals/tasks) that a
// maintainer runs by hand before a release, so two SlashForge versions can be
// compared on the same tasks. It lives in the source repo only: package.json
// "files" ships bin/ and templates/, never this. Node built-ins only.
//
//   node scripts/evals.js prepare <task|all> --out <dir>
//   node scripts/evals.js score <dir> --version <v> [--out result.json]
//   node scripts/evals.js compare <a.json> <b.json>
//
// The agent run itself stays manual: SlashForge cannot drive a coding agent
// deterministically. What this makes deterministic is the fixture each run starts
// from and the scoring afterwards.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const TASKS_DIR = path.join(__dirname, '..', 'evals', 'tasks');

function loadTasks(dir = TASKS_DIR) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'task.json')))
    .map((e) => ({ ...JSON.parse(fs.readFileSync(path.join(dir, e.name, 'task.json'), 'utf8')), dir: path.join(dir, e.name) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=evals', '-c', 'user.email=evals@localhost', ...args], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
}

// Builds <out>/<id>/ from the fixture: a git repo with one baseline commit, plus any
// seeded files (kept out of the commit — they are run state, like .slashforge/).
function prepare(task, out) {
  const sandbox = path.join(out, task.id);
  if (fs.existsSync(sandbox)) throw new Error(`${sandbox} already exists — choose a fresh --out`);
  copyDir(path.join(task.dir, 'repo'), sandbox);
  git(sandbox, 'init', '-q');
  git(sandbox, 'add', '-A');
  git(sandbox, 'commit', '-q', '-m', 'eval baseline');
  for (const [from, to] of Object.entries(task.seed || {})) {
    fs.mkdirSync(path.dirname(path.join(sandbox, to)), { recursive: true });
    fs.copyFileSync(path.join(task.dir, from), path.join(sandbox, to));
  }
  return sandbox;
}

// One path segment may be a * wildcard; there is deliberately no **.
function expand(root, pattern) {
  let bases = [root];
  for (const seg of pattern.split('/')) {
    const next = [];
    const re = new RegExp('^' + seg.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
    for (const b of bases) {
      if (!fs.existsSync(b) || !fs.statSync(b).isDirectory()) continue;
      for (const name of fs.readdirSync(b)) if (re.test(name)) next.push(path.join(b, name));
    }
    bases = next;
  }
  return bases.filter((p) => fs.existsSync(p) && fs.statSync(p).isFile());
}

// The most recent checkpoint's counters (see templates/slashforge-workflow-evals.md).
function readMetrics(sandbox) {
  const dir = path.join(sandbox, '.slashforge');
  if (!fs.existsSync(dir)) return null;
  const ckpts = fs.readdirSync(dir).filter((f) => /^run_.*\.ckpt\.json$/.test(f))
    .map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  if (!ckpts.length) return null;
  try { return JSON.parse(fs.readFileSync(ckpts[0], 'utf8')).metrics || null; } catch { return null; }
}

const dig = (obj, dotted) => dotted.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

function runCheck(check, sandbox, metrics) {
  const name = check.name || check.type;
  switch (check.type) {
    case 'command': {
      const r = spawnSync(check.run, { cwd: sandbox, shell: true, encoding: 'utf8' });
      return { name, ok: r.status === 0, detail: r.status === 0 ? '' : `exit ${r.status}` };
    }
    case 'file-exists': {
      const n = expand(sandbox, check.glob).length;
      return { name, ok: n > 0, detail: `${n} match(es) for ${check.glob}` };
    }
    case 'file-contains':
    case 'file-lacks': {
      const re = new RegExp(check.pattern.replace(/^\(\?([a-z]+)\)/, ''), (check.pattern.match(/^\(\?([a-z]+)\)/) || [, ''])[1] + 'm');
      const files = expand(sandbox, check.glob);
      const hit = files.some((f) => re.test(fs.readFileSync(f, 'utf8')));
      if (check.type === 'file-lacks') return { name, ok: files.length > 0 && !hit, detail: files.length ? '' : `no file matches ${check.glob}` };
      return { name, ok: hit, detail: files.length ? '' : `no file matches ${check.glob}` };
    }
    case 'metric-max': {
      const v = metrics ? dig(metrics, check.metric) : undefined;
      if (typeof v !== 'number') return { name, ok: false, detail: `metric ${check.metric} not recorded` };
      return { name, ok: v <= check.max, detail: `${v} (max ${check.max})` };
    }
    default:
      return { name, ok: false, detail: `unknown check type ${check.type}` };
  }
}

function score(task, sandbox) {
  const metrics = readMetrics(sandbox);
  const checks = task.checks.map((c) => runCheck(c, sandbox, metrics));
  return { id: task.id, passed: checks.every((c) => c.ok), checks, metrics };
}

function compare(a, b) {
  const byId = (r) => Object.fromEntries(r.tasks.map((t) => [t.id, t]));
  const A = byId(a); const B = byId(b);
  const lines = [`${a.version}  →  ${b.version}`, ''];
  let regressions = 0;
  for (const id of [...new Set([...Object.keys(A), ...Object.keys(B)])].sort()) {
    const ta = A[id]; const tb = B[id];
    if (!ta || !tb) { lines.push(`${id.padEnd(16)} only in ${ta ? a.version : b.version}`); continue; }
    const verdict = ta.passed && !tb.passed ? 'REGRESSION' : !ta.passed && tb.passed ? 'fixed' : 'same';
    if (verdict === 'REGRESSION') regressions += 1;
    const m = ['verify_retries', 'review_failures'].map((k) => {
      const x = ta.metrics && ta.metrics[k]; const y = tb.metrics && tb.metrics[k];
      return typeof x === 'number' && typeof y === 'number' ? `${k} ${x}→${y}` : null;
    }).filter(Boolean).join(', ');
    lines.push(`${id.padEnd(16)} ${ta.passed ? 'pass' : 'FAIL'} → ${tb.passed ? 'pass' : 'FAIL'}  ${verdict}${m ? `  (${m})` : ''}`);
    for (const c of tb.checks.filter((c) => !c.ok)) lines.push(`    ✗ ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
  }
  return { text: lines.join('\n'), regressions };
}

function flag(argv, name) {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
}

function main(argv) {
  const [cmd, arg] = argv;
  if (cmd === 'prepare') {
    const out = flag(argv, '--out');
    if (!arg || !out) throw new Error('usage: prepare <task|all> --out <dir>');
    const tasks = loadTasks().filter((t) => arg === 'all' || t.id === arg);
    if (!tasks.length) throw new Error(`no task "${arg}"`);
    fs.mkdirSync(out, { recursive: true });
    for (const t of tasks) {
      const sandbox = prepare(t, path.resolve(out));
      console.log(`\n[${t.id}] ${t.title}\n  sandbox: ${sandbox}\n  install the SlashForge version under test there, open your agent in it, and run:\n  ${t.command}\n  prompt:  ${t.prompt}`);
    }
    console.log('\nWhen every run is finished: node scripts/evals.js score <dir> --version <v> --out <result.json>');
    return 0;
  }
  if (cmd === 'score') {
    const version = flag(argv, '--version');
    if (!arg || !version) throw new Error('usage: score <dir> --version <v> [--out result.json]');
    const tasks = loadTasks().filter((t) => fs.existsSync(path.join(arg, t.id)));
    const result = { version, scored_at: new Date().toISOString(), tasks: tasks.map((t) => score(t, path.join(arg, t.id))) };
    const out = flag(argv, '--out');
    if (out) fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
    for (const t of result.tasks) console.log(`${t.passed ? 'pass' : 'FAIL'}  ${t.id}${t.passed ? '' : '  ' + t.checks.filter((c) => !c.ok).map((c) => c.name).join('; ')}`);
    return result.tasks.every((t) => t.passed) ? 0 : 1;
  }
  if (cmd === 'compare') {
    const b = argv[2];
    if (!arg || !b) throw new Error('usage: compare <a.json> <b.json>');
    const { text, regressions } = compare(JSON.parse(fs.readFileSync(arg, 'utf8')), JSON.parse(fs.readFileSync(b, 'utf8')));
    console.log(text);
    return regressions ? 1 : 0;
  }
  throw new Error('usage: evals.js prepare|score|compare — see evals/README.md');
}

if (require.main === module) {
  try { process.exit(main(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exit(2); }
}

module.exports = { loadTasks, prepare, score, compare, expand, readMetrics };
