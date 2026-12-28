const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'templates', 'slashforge-scan.cjs');
const RECORD = '.slashforge/security/record.json';

const write = (dir, file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

function project(t, files, { git = true, ignore = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-scan-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  if (git) execFileSync('git', ['init', '-q'], { cwd: dir });
  if (ignore) write(dir, '.gitignore', '.slashforge/\n');
  for (const [file, text] of Object.entries(files)) write(dir, file, text);
  return dir;
}

function run(dir, ...args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, err: r.stderr, out: r.stdout.startsWith('{') || r.stdout.startsWith('[') ? JSON.parse(r.stdout) : null };
}

function scanAll(dir) {
  for (;;) {
    const { out } = run(dir, 'take', 'all');
    if (out.files.length) run(dir, 'done', 'all');
    if (!out.remaining) return;
  }
}

const status = (dir) => run(dir, 'status', '--list').out;

test('a first run sees every file as new', (t) => {
  const dir = project(t, { 'a.js': '1', 'src/b.js': '2' });
  const s = status(dir);
  assert.equal(s.record, 'none');
  assert.equal(s.root, fs.realpathSync(dir));
  assert.deepEqual(s.new, ['.gitignore', 'a.js', 'src/b.js']);
});

test('a reviewed file stays covered until its content changes, committed or not', (t) => {
  const dir = project(t, { 'a.js': '1', 'b.js': '2' });
  scanAll(dir);
  assert.equal(status(dir).counts.covered, 3);
  write(dir, 'a.js', '1 changed');
  write(dir, 'c.js', '3');
  const s = status(dir);
  assert.deepEqual([s.changed, s.new, s.uncovered], [['a.js'], ['c.js'], []]);
});

test('a deleted file is dropped and a renamed one is new', (t) => {
  const dir = project(t, { 'a.js': '1', 'b.js': '2' });
  scanAll(dir);
  fs.rmSync(path.join(dir, 'a.js'));
  fs.renameSync(path.join(dir, 'b.js'), path.join(dir, 'moved.js'));
  const s = status(dir);
  assert.deepEqual(s.deleted, ['a.js', 'b.js']);
  assert.deepEqual(s.new, ['moved.js']);
});

test('a stopped scan leaves the rest uncovered and continues', (t) => {
  const files = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`f${String(i).padStart(2, '0')}.js`, 'x']));
  const dir = project(t, files);
  const first = run(dir, 'take', 'all').out;
  assert.equal(first.files.length, 25);
  run(dir, 'done', 'all');
  assert.equal(status(dir).counts.uncovered, 6);
  scanAll(dir);
  assert.equal(status(dir).counts.covered, 31);
});

test('a file edited after it was handed out is not covered', (t) => {
  const dir = project(t, { 'a.js': '1' });
  run(dir, 'take', 'all');
  write(dir, 'a.js', 'edited while being reviewed');
  run(dir, 'done', 'all');
  assert.deepEqual(status(dir).changed, ['a.js']);
});

test('files are marked by number, and only after being handed out', (t) => {
  const dir = project(t, { 'a.js': '1', '$(touch pwned).js': '2' });
  assert.equal(run(dir, 'done', '1').code, 2);
  const { files } = run(dir, 'take', 'all').out;
  assert.deepEqual(files.map((f) => f.n), [1, 2, 3]);
  run(dir, 'done', '1');
  assert.equal(status(dir).counts.covered, 1);
  assert.equal(run(dir, 'done', 'a.js').code, 2);
});

test('a named path with nothing to scan is reported as not matched', (t) => {
  const dir = project(t, { 'src/a.js': '1', 'vendor/b.js': '2' });
  const matched = (p) => run(dir, 'status', '--path', p).out.matched;
  assert.deepEqual([matched('src'), matched('vendor'), matched('nope')], [1, 0, 0]);
});

test('the history report is cut down to locations and removed', (t) => {
  const dir = project(t, { 'a.js': '1' });
  const tmp = run(dir, 'tmp').out.dir;
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const report = path.join(tmp, 'gitleaks.json');
  fs.writeFileSync(report, JSON.stringify([{ RuleID: 'r', File: 'a.js', StartLine: 3, Commit: 'abc', Fingerprint: 'abc:a.js:r:3', Secret: 'S3CRET', Match: 'S3CRET' }]));
  const r = run(dir, 'history', report);
  assert.deepEqual(r.out, [{ rule: 'r', file: 'a.js', line: 3, commit: 'abc', fingerprint: 'abc:a.js:r:3' }]);
  assert.equal(fs.existsSync(report), false);
  assert.equal(run(dir, 'history', report).code, 2);
  assert.equal(run(dir, 'history', path.join(dir, 'a.js')).code, 2);
  assert.ok(fs.existsSync(path.join(dir, 'a.js')), 'a project file is never deleted');
});

test('a damaged record is reported and treated as a first run', (t) => {
  const dir = project(t, { 'a.js': '1' });
  write(dir, RECORD, '{ not json');
  const s = status(dir);
  assert.equal(s.record, 'damaged');
  assert.ok(s.new.includes('a.js'));
});

test('reset makes files pending again, all of them or one folder', (t) => {
  const dir = project(t, { 'a.js': '1', 'src/b.js': '2' });
  scanAll(dir);
  run(dir, 'reset', '--path', 'src');
  assert.deepEqual(status(dir).uncovered, ['src/b.js']);
  run(dir, 'reset');
  assert.equal(status(dir).counts.covered, 0);
});

test('nothing is written while .slashforge/ is not ignored', (t) => {
  const dir = project(t, { 'a.js': '1' }, { ignore: false });
  assert.equal(status(dir).ignored, false);
  assert.equal(run(dir, 'take', 'all').code, 3);
  assert.equal(fs.existsSync(path.join(dir, '.slashforge')), false);
});

test('env files are flagged and never handed out; examples are reviewed', (t) => {
  const dir = project(t, { '.env': 'A=1', '.env.example': 'A=', '.env.local': 'B=1' });
  write(dir, '.gitignore', '.slashforge/\n.env.local\n');
  const s = status(dir);
  assert.deepEqual(s.envFiles, ['.env']);
  assert.ok(s.new.includes('.env.example'));
  assert.ok(!run(dir, 'take', 'all').out.files.some((f) => f.path === '.env'));
});

test('third-party code, binaries, generated files and lockfiles are not handed out', (t) => {
  const dir = project(t, { 'a.js': '1', 'node_modules/x/i.js': '1', 'logo.bin': 'a\0b', 'x.min.js': '1', 'package-lock.json': '{}' });
  const s = status(dir);
  assert.deepEqual(s.notScanned, { generated: 1, binary: 1 });
  assert.deepEqual(s.new, ['.gitignore', 'a.js']);
  assert.deepEqual(s.dependencyFiles, ['package-lock.json']);
  assert.ok(s.skipped.includes('node_modules'));
});

test('a folder without git is scanned the same way', (t) => {
  const dir = project(t, { 'a.js': '1', 'build/out.js': '1' }, { git: false, ignore: false });
  const s = status(dir);
  assert.deepEqual([s.git, s.ignored, s.new], [false, true, ['a.js']]);
  scanAll(dir);
  assert.equal(status(dir).counts.covered, 1);
});

test('a changed checks version is reported', (t) => {
  const dir = project(t, { 'a.js': '1' });
  scanAll(dir);
  const record = JSON.parse(fs.readFileSync(path.join(dir, RECORD), 'utf8'));
  write(dir, RECORD, JSON.stringify({ ...record, checks: 0 }));
  assert.equal(status(dir).checks, 'changed');
  write(dir, 'a.js', '2');
  scanAll(dir);
  assert.equal(status(dir).checks, 'changed', 'a partial scan does not hide it');
  run(dir, 'reset');
  assert.equal(status(dir).checks, 'current');
});

test('an accepted finding reopens only when its file changes; a deleted file closes an open one', (t) => {
  const dir = project(t, { 'a.js': '1', 'b.js': '2' });
  const finding = (id, file) => write(dir, `.slashforge/security/findings/${id}.md`,
    `# ${id}: x\n\n- Severity: High\n- Status: open\n- Source: code\n- File: ${file}:1\n`);
  finding('SEC-001', 'a.js');
  finding('SEC-002', 'b.js');
  const action = () => Object.fromEntries(run(dir, 'findings').out.map((f) => [f.id, f.action]));
  assert.deepEqual(action(), { 'SEC-001': 'recheck', 'SEC-002': 'recheck' });
  run(dir, 'accept', 'SEC-001');
  fs.rmSync(path.join(dir, 'b.js'));
  assert.deepEqual(action(), { 'SEC-001': 'none', 'SEC-002': 'close' });
  write(dir, 'a.js', 'changed');
  assert.equal(action()['SEC-001'], 'recheck');
});

const GUIDE = path.join(__dirname, '..', 'templates', 'slashforge-workflow-scan.md');
const { CHECKS_VERSION } = require(SCRIPT);

test('the check list cannot change without a new checks version', () => {
  const body = fs.readFileSync(GUIDE, 'utf8');
  const section = body.slice(body.indexOf('## What to check'), body.indexOf('## Dependencies'));
  const pinned = path.join(__dirname, 'fixtures', `scan-checks-v${CHECKS_VERSION}.md`);
  assert.equal(section, fs.readFileSync(pinned, 'utf8'));
});

test('the security command ships and runs only when typed', () => {
  const { COMMAND_FILES, GUIDE_FILES } = require('../bin/install.js');
  assert.ok(COMMAND_FILES.includes(path.join('slashforge', 'security.md')));
  assert.ok(GUIDE_FILES.includes('slashforge-workflow-scan.md'));
  const command = fs.readFileSync(path.join(__dirname, '..', 'templates', 'slashforge', 'security.md'), 'utf8');
  assert.match(command, /^disable-model-invocation: true$/m);
});

test('setup follows the scan guide on every host', () => {
  const setup = fs.readFileSync(path.join(__dirname, '..', 'templates', 'slashforge', 'setup.md'), 'utf8');
  assert.match(setup, /The security scan \(all flows\)/);
  assert.match(setup, /slashforge-workflow-scan\.md` § In setup/);
});

test('status says whether gitleaks is on the PATH, ignoring relative entries', (t) => {
  const dir = project(t, { 'a.js': '1', 'gitleaks': '#!/bin/sh\n' });
  fs.chmodSync(path.join(dir, 'gitleaks'), 0o755);
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-bin-'));
  t.after(() => fs.rmSync(bin, { recursive: true, force: true }));
  const found = (PATH) => {
    const r = spawnSync(process.execPath, [SCRIPT, 'status'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH } });
    return JSON.parse(r.stdout).gitleaks;
  };
  const gitDirs = process.env.PATH.split(path.delimiter).filter((d) => !fs.existsSync(path.join(d, 'gitleaks')));
  assert.equal(found(['.', ...gitDirs].join(path.delimiter)), false);
  write(bin, 'gitleaks', '#!/bin/sh\n');
  fs.chmodSync(path.join(bin, 'gitleaks'), 0o755);
  assert.equal(found([bin, ...gitDirs].join(path.delimiter)), true);
});
