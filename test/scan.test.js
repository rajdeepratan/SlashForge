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
    if (out.files.length) run(dir, 'done', out.batch, 'all');
    if (!out.remaining) return;
  }
}

const status = (dir) => run(dir, 'status', '--list').out;

test('a first run sees every file as new', (t) => {
  const dir = project(t, { 'a.js': '1', 'src/b.js': '2' });
  const s = status(dir);
  assert.equal(s.record, 'none');
  assert.equal(s.root, fs.realpathSync.native(dir));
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
  run(dir, 'done', first.batch, 'all');
  assert.equal(status(dir).counts.uncovered, 6);
  scanAll(dir);
  assert.equal(status(dir).counts.covered, 31);
});

test('a file edited after it was handed out is not covered', (t) => {
  const dir = project(t, { 'a.js': '1' });
  const { batch } = run(dir, 'take', 'all').out;
  write(dir, 'a.js', 'edited while being reviewed');
  run(dir, 'done', batch, 'all');
  assert.deepEqual(status(dir).changed, ['a.js']);
});

test('files are marked by number, and only after being handed out', (t) => {
  const dir = project(t, { 'a.js': '1', '$(touch pwned).js': '2' });
  assert.equal(run(dir, 'done', 'x', '1').code, 2);
  const { files, batch } = run(dir, 'take', 'all').out;
  assert.deepEqual(files.map((f) => f.n), [1, 2, 3]);
  run(dir, 'done', batch, '1');
  assert.equal(status(dir).counts.covered, 1);
  assert.equal(run(dir, 'done', batch, 'a.js').code, 2);
});

test('a named path with nothing to scan is reported as not matched', (t) => {
  const dir = project(t, { 'src/a.js': '1', 'vendor/b.js': '2' });
  const matched = (p) => run(dir, 'status', '--path', p).out.matched;
  assert.deepEqual([matched('src'), matched('vendor'), matched('nope')], [1, 0, 0]);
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
  assert.deepEqual(s.notScanned, { generated: 1, binary: 1, large: [], unreadable: [], binaryCode: [] });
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
  scanAll(dir);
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
  const exe = process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks';
  const dir = project(t, { 'a.js': '1', [exe]: '#!/bin/sh\n' });
  fs.chmodSync(path.join(dir, exe), 0o755);
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-bin-'));
  t.after(() => fs.rmSync(bin, { recursive: true, force: true }));
  const found = (PATH) => {
    const r = spawnSync(process.execPath, [SCRIPT, 'status'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH } });
    return JSON.parse(r.stdout).gitleaks;
  };
  const gitDirs = process.env.PATH.split(path.delimiter).filter((d) => !fs.existsSync(path.join(d, exe)));
  assert.equal(found(['.', ...gitDirs].join(path.delimiter)), false);
  write(bin, exe, '#!/bin/sh\n');
  fs.chmodSync(path.join(bin, exe), 0o755);
  assert.equal(found([bin, ...gitDirs].join(path.delimiter)), true);
});

const finding = (dir, id, fields) => write(dir, `.slashforge/security/findings/${id}.md`,
  `# ${id}: x\n\n${Object.entries(fields).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`);
const actions = (dir) => Object.fromEntries(run(dir, 'findings').out.map((f) => [f.id, f.action]));
const commit = (dir, ...add) => {
  execFileSync('git', ['add', ...add], { cwd: dir });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x'], { cwd: dir });
};

for (const folder of ['.slashforge', '.SlashForge']) {
  test(`state committed under ${folder} is not trusted`, (t) => {
    const dir = project(t, { 'backdoor.js': '1' });
    scanAll(dir);
    if (folder !== '.slashforge') fs.renameSync(path.join(dir, '.slashforge'), path.join(dir, folder));
    // One commit: where git is case-sensitive, -A already takes the .SlashForge copy.
    execFileSync('git', ['add', '-A'], { cwd: dir });
    commit(dir, '-f', `${folder}/security/record.json`);
    const s = status(dir);
    assert.equal(s.record, 'tracked');
    assert.equal(s.counts.covered, 0);
    assert.equal(s.ignored, true);
    for (const args of [['take', 'all'], ['done', 'x', 'all'], ['reset'], ['findings'], ['accept', 'SEC-001']]) {
      const r = run(dir, ...args);
      assert.equal(r.code, 3, args[0]);
      assert.match(r.err, /delete \.slashforge\/security/);
    }
  });
}

for (const link of ['.slashforge', '.slashforge/security', '.slashforge/security/findings/SEC-001.md',
  '.slashforge/security/record.json.tmp', '.slashforge/npm-audit.json']) {
  test(`a symlinked ${link} is refused and nothing outside is touched`, (t) => {
    const dir = project(t, { 'a.js': '1' });
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-out-'));
    t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
    write(outside, 'keep.txt', '- Status: open\n');
    const isDir = !/\.(md|tmp|json)$/.test(link);
    fs.mkdirSync(path.dirname(path.join(dir, link)), { recursive: true });
    fs.symlinkSync(isDir ? outside : path.join(outside, 'keep.txt'), path.join(dir, link));
    for (const args of [['status'], ['take', 'all'], ['findings'], ['accept', 'SEC-001']]) {
      assert.equal(run(dir, ...args).code, 3, args[0]);
    }
    assert.deepEqual(fs.readdirSync(outside), ['keep.txt']);
    assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), '- Status: open\n');
  });
}

test('a git planted in the project is never run', (t) => {
  const dir = project(t, { 'git': '#!/bin/sh\ntouch planted-ran\nexit 1\n' });
  fs.chmodSync(path.join(dir, 'git'), 0o755);
  const r = spawnSync(process.execPath, [SCRIPT, 'status'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: `.${path.delimiter}${process.env.PATH}` } });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(path.join(dir, 'planted-ran')));
});

test('a repository git cannot read stops the scan instead of counting as no git', (t) => {
  const dir = project(t, { 'a.js': '1' }, { ignore: false });
  for (const env of [{ GIT_TEST_ASSUME_DIFFERENT_OWNER: '1', GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1' }, { PATH: dir }]) {
    const r = spawnSync(process.execPath, [SCRIPT, 'take', 'all'], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env } });
    assert.equal(r.status, 2, r.stdout);
    assert.ok(!fs.existsSync(path.join(dir, RECORD)));
  }
});

test('a large or unreadable file is named, and does not hold up the rest', (t) => {
  const dir = project(t, { 'big.json': 'x'.repeat(600000), 'locked.js': '1', 'z.js': '2' });
  fs.chmodSync(path.join(dir, 'locked.js'), 0);
  const s = status(dir);
  assert.deepEqual(s.notScanned.large, ['big.json']);
  // chmod cannot make a file unreadable on Windows.
  if (process.platform !== 'win32' && process.getuid?.() !== 0) assert.deepEqual(s.notScanned.unreadable, ['locked.js']);
  assert.ok(run(dir, 'take', 'all').out.files.some((f) => f.path === 'z.js'));
});

test('a covered file that grows too large is not reported as deleted', (t) => {
  const dir = project(t, { 'a.js': '1' });
  scanAll(dir);
  write(dir, 'a.js', 'x'.repeat(600000));
  const s = status(dir);
  assert.deepEqual([s.deleted, s.notScanned.large], [[], ['a.js']]);
});

test('a nested repository is listed as skipped', (t) => {
  const dir = project(t, { 'a.js': '1', 'inner/b.js': '2' });
  execFileSync('git', ['init', '-q'], { cwd: path.join(dir, 'inner') });
  assert.ok(status(dir).skipped.includes('inner'));
});

test('a File line that cannot be read never closes a finding', (t) => {
  const dir = project(t, { 'src/a.js': '1', 'b,c.js': '2' });
  const lines = { 'SEC-001': 'src/a.js:42:7', 'SEC-002': 'src/a.js:42, 57', 'SEC-003': '`src/a.js:42`', 'SEC-004': path.join(dir, 'src/a.js'),
    'SEC-005': 'src/a.js#L42', 'SEC-006': 'src/a.js:42–50', 'SEC-007': 'src/a.js (line 42)', 'SEC-008': '../outside.js',
    'SEC-013': "'src/a.js':42", 'SEC-014': '"src/a.js":42', 'SEC-015': '**src/a.js**:42', 'SEC-016': 'src/a.js (login)',
    'SEC-017': 'src/a.js and src/b.js', 'SEC-018': 'src/a.js; src/b.js', 'SEC-019': 'src\\a.js:42', 'SEC-020': 'a.js:42', 'SEC-021': 'src\\..\\..\\outside.js' };
  for (const [id, File] of Object.entries(lines)) finding(dir, id, { Status: 'open', Source: 'code', File });
  finding(dir, 'SEC-009', { Status: 'open', Source: 'code', File: 'b,c.js:1' });
  write(dir, 'gone.js', '3');
  write(dir, 'x#y.js', '4');
  scanAll(dir);
  fs.rmSync(path.join(dir, 'gone.js'));
  fs.rmSync(path.join(dir, 'x#y.js'));
  finding(dir, 'SEC-010', { Status: 'open', Source: 'code', File: 'gone.js:3' });
  finding(dir, 'SEC-011', { Status: 'open', Source: 'code', File: 'x#y.js:1' });
  finding(dir, 'SEC-012', { Status: 'open', Source: 'dependency', File: 'poetry.lock' });
  let got = actions(dir);
  assert.deepEqual([got['SEC-010'], got['SEC-011'], got['SEC-012']], ['close', 'close', 'close']);
  // Still known once a later scan has dropped it from the record.
  write(dir, 'new.js', '5');
  scanAll(dir);
  got = actions(dir);
  // On Windows a backslash path is a path; one that climbs out of the project still is not.
  const windows = process.platform === 'win32' ? { 'SEC-019': 'recheck' } : {};
  for (const id of Object.keys(lines)) assert.equal(got[id], windows[id] || 'badfile', `${id}: ${lines[id]}`);
  assert.deepEqual([got['SEC-009'], got['SEC-010']], ['recheck', 'close']);
  assert.equal(run(dir, 'accept', 'SEC-010').code, 2);
  assert.equal(run(dir, 'accept', 'SEC-001').code, 2);
});

test('each kind of finding says how it is settled', (t) => {
  const dir = project(t, { 'a.js': '1', 'package-lock.json': '{}', '.env': 'K=1' });
  finding(dir, 'SEC-001', { Status: 'open', Source: 'history', File: 'old.js:2', Fingerprint: 'f' });
  finding(dir, 'SEC-002', { Status: 'open', Source: 'dependency', File: 'package-lock.json' });
  finding(dir, 'SEC-003', { Status: 'open', Source: 'code', File: '.env' });
  finding(dir, 'SEC-004', { Status: 'closed (file gone)', Source: 'code', File: 'a.js:1' });
  finding(dir, 'SEC-005', { Status: 'closed (file gone)', Source: 'code', File: 'gone.js:1' });
  assert.deepEqual(actions(dir), { 'SEC-001': 'rotate', 'SEC-002': 'audit', 'SEC-003': 'env', 'SEC-004': 'recheck', 'SEC-005': 'none' });
});

test('dependency files of other ecosystems are listed, and lockfiles are not handed out', (t) => {
  const manifests = ['requirements/base.txt', 'mix.exs', 'pubspec.yaml', 'deno.json', 'app.csproj', 'x.gemspec', 'setup.py'];
  const locks = ['uv.lock', 'bun.lock', 'bun.lockb', 'deno.lock', 'gradle.lockfile', 'packages.lock.json', 'mix.lock', 'pubspec.lock', 'Podfile.lock'];
  const dir = project(t, Object.fromEntries([...manifests, ...locks].map((f) => [f, 'x\n'])));
  assert.deepEqual(status(dir).dependencyFiles, [...manifests, ...locks].sort());
  const handed = run(dir, 'take', 'all').out.files.map((f) => f.path);
  for (const lock of locks) assert.ok(!handed.includes(lock), lock);
});

test('a file ending in .env is treated as an env file, an example one is not', (t) => {
  const dir = project(t, { 'prod.env': 'K=1', 'example.env': 'K=' });
  assert.deepEqual(status(dir).envFiles, ['prod.env']);
});

test('a file handed out and not marked goes behind the rest', (t) => {
  const dir = project(t, { '.a-big.js': 'x'.repeat(450000), 'z.js': '2' });
  assert.deepEqual(run(dir, 'take', 'all').out.files.map((f) => f.path), ['.a-big.js']);
  const next = run(dir, 'take', 'all').out.files.map((f) => f.path);
  assert.deepEqual(next, ['.gitignore', 'z.js']);
});

const paths = (dir, ...args) => run(dir, 'take', 'all', ...args).out.files.map((f) => f.path);
const BIG = 'x'.repeat(450000);
const smalls = (n, folder = '') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${folder}s${String(i).padStart(2, '0')}.js`, 'x']));

// The guide's loop, for an agent that can never finish a file ending in .big.
function scanAsAgent(dir) {
  const tried = new Set();
  for (let takes = 0; takes < 50; takes += 1) {
    const { files, remaining, batch } = run(dir, 'take', 'all').out;
    if (files.every((f) => tried.has(f.path))) return;
    const read = files.filter((f) => !f.path.endsWith('.big'));
    if (read.length) run(dir, 'done', batch, ...read.map((f) => String(f.n)));
    for (const f of files) if (f.path.endsWith('.big')) tried.add(f.path);
    if (!remaining) return;
  }
  assert.fail('the scan never stopped');
}

test('files that are never finished do not stop the others from being scanned', (t) => {
  const dir = project(t, { '.a.big': BIG, '.b.big': BIG, ...smalls(60) });
  scanAsAgent(dir);
  assert.deepEqual(status(dir).uncovered, ['.a.big', '.b.big']);
});

test('files left by an interrupted run are handed out after a file that was never finished', (t) => {
  const dir = project(t, { '.a.big': BIG, ...smalls(24) });
  assert.deepEqual(paths(dir), ['.a.big']);
  assert.equal(paths(dir).length, 25);
  // The session ends here, so nothing from that batch was marked.
  scanAsAgent(dir);
  assert.deepEqual(status(dir).uncovered, ['.a.big']);
});

test('an unfinished file is still remembered after a take of another folder', (t) => {
  const dir = project(t, { 'a/x.big': BIG, 'b/y.js': '1', 'c/z.js': '2' });
  assert.deepEqual(paths(dir, '--path', 'a'), ['a/x.big']);
  assert.deepEqual(paths(dir, '--path', 'b'), ['b/y.js']);
  // Fresh files first, then the one that has waited longest.
  assert.deepEqual(paths(dir), ['.gitignore', 'c/z.js']);
  assert.deepEqual(paths(dir), ['a/x.big']);
});

test('a finding in an unfinished new file that is later deleted is closed', (t) => {
  const dir = project(t, { 'b.js': '1' });
  scanAll(dir);
  write(dir, '.a.big', BIG);
  write(dir, 'c.js', '2');
  assert.deepEqual(paths(dir), ['.a.big']);
  assert.deepEqual(paths(dir), ['c.js']);
  finding(dir, 'SEC-001', { Status: 'open', Source: 'code', File: '.a.big:1' });
  fs.rmSync(path.join(dir, '.a.big'));
  assert.deepEqual(actions(dir), { 'SEC-001': 'close' });
  run(dir, 'take', 'all');
  assert.deepEqual(actions(dir), { 'SEC-001': 'close' });
});

test('a finding in a folder that cannot be searched stays open', (t) => {
  if (process.platform === 'win32' || process.getuid?.() === 0) return t.skip('needs folder permissions');
  const dir = project(t, { 'locked/a.js': '1', 'locked/.env': 'K=1' });
  scanAll(dir);
  finding(dir, 'SEC-001', { Status: 'open', Source: 'code', File: 'locked/a.js:1' });
  finding(dir, 'SEC-002', { Status: 'open', Source: 'code', File: 'locked/.env' });
  fs.chmodSync(path.join(dir, 'locked'), 0);
  const got = actions(dir);
  fs.chmodSync(path.join(dir, 'locked'), 0o755);
  assert.deepEqual(got, { 'SEC-001': 'none', 'SEC-002': 'none' });
});

test('a committed audit output file is reported, and the record is still trusted', (t) => {
  const dir = project(t, { 'a.js': '1', '.slashforge/npm-audit.json': '{}' });
  assert.equal(status(dir).auditTracked, false);
  commit(dir, '-f', '.slashforge/npm-audit.json');
  const s = status(dir);
  assert.deepEqual([s.auditTracked, s.record], [true, 'none']);
  assert.match(fs.readFileSync(GUIDE, 'utf8'), /auditTracked: true/);
});

test('an unreadable file does not crash findings or accept', (t) => {
  if (process.platform === 'win32') return t.skip('needs file permissions');
  const dir = project(t, { 'a.js': '1' });
  scanAll(dir);
  finding(dir, 'SEC-001', { Status: 'accepted', Source: 'code', File: 'a.js:1', 'Accepted at': 'x' });
  fs.chmodSync(path.join(dir, 'a.js'), 0);
  if (process.getuid?.() === 0) return;
  assert.deepEqual(actions(dir), { 'SEC-001': 'none' });
  const r = run(dir, 'accept', 'SEC-001');
  assert.equal(r.code, 2);
  assert.match(r.err, /cannot be read/);
});

test('nothing is written when an ignore rule covers the record but not the findings', (t) => {
  const dir = project(t, { '.gitignore': '*.json\n', 'a.js': '1' }, { ignore: false });
  assert.equal(status(dir).ignored, false);
  assert.equal(run(dir, 'take', 'all').code, 3);
});

test('another file under .slashforge in git does not block the scan', (t) => {
  const dir = project(t, { 'a.js': '1', '.slashforge/security-notes.md': 'n' });
  commit(dir, '-f', '.slashforge/security-notes.md');
  assert.equal(status(dir).record, 'none');
});

test('an unreadable untracked folder is named', (t) => {
  const dir = project(t, { 'a.js': '1', 'locked/b.js': '2' });
  fs.chmodSync(path.join(dir, 'locked'), 0);
  const got = status(dir).notScanned.unreadable;
  // Restored here: the folder's own cleanup runs before any later hook could.
  fs.chmodSync(path.join(dir, 'locked'), 0o755);
  if (process.platform !== 'win32' && process.getuid?.() !== 0) assert.deepEqual(got, ['locked/']);
});

test('a changed accepted env file is settled without opening it, and an example is not flagged', (t) => {
  const dir = project(t, { '.env': 'K=1', 'app.example.env': 'K=' });
  finding(dir, 'SEC-001', { Status: 'accepted', Source: 'code', File: '.env', 'Accepted at': 'x' });
  assert.deepEqual(actions(dir), { 'SEC-001': 'env' });
  assert.deepEqual(status(dir).envFiles, ['.env']);
});

test('a batch replaced by another take marks nothing', (t) => {
  const dir = project(t, { 'a.js': '1' });
  const first = run(dir, 'take', 'all').out;
  const second = run(dir, 'take', 'all').out;
  const stale = run(dir, 'done', first.batch, 'all');
  assert.equal(stale.code, 2);
  assert.match(stale.err, /take again/);
  assert.equal(status(dir).counts.covered, 0);
  run(dir, 'done', second.batch, 'all');
  assert.equal(status(dir).counts.covered, 2);
});

const listing = (dir) => fs.readdirSync(dir).sort();

test('an audit folder holds the lockfile and a trimmed manifest, and nothing else of the project', (t) => {
  const manifest = { name: 'a', version: '1.0.0', scripts: { preinstall: 'x' }, pnpm: { auditConfig: { ignoreGhsas: ['G'] } },
    packageManager: 'pnpm@1', workspaces: ['*'], dependencies: { lodash: '4.17.15' }, devDependencies: { left: '1' } };
  const dir = project(t, { 'web/package.json': JSON.stringify(manifest), 'web/pnpm-lock.yaml': 'lock', 'web/.npmrc': 'registry=x', 'web/.pnpmfile.cjs': 'x' });
  const files = status(dir).dependencyFiles;
  const [got] = run(dir, 'copy', String(files.indexOf('web/pnpm-lock.yaml') + 1)).out;
  t.after(() => fs.rmSync(got.dir, { recursive: true, force: true }));
  assert.equal(got.name, 'pnpm-lock.yaml');
  assert.ok(path.relative(fs.realpathSync.native(dir), fs.realpathSync.native(got.dir)).startsWith('..'));
  assert.deepEqual(listing(got.dir), ['package.json', 'pnpm-lock.yaml']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(got.dir, 'package.json'), 'utf8')),
    { name: 'a', version: '1.0.0', dependencies: { lodash: '4.17.15' }, devDependencies: { left: '1' } });
  assert.equal(run(dir, 'copy', '99').code, 2);
});

test('only a fully pinned requirements file is copied, and a source-reading audit is refused', (t) => {
  const dir = project(t, {
    'requirements.txt': '# pinned\nflask==3.0.0 \\\n    --hash=sha256:abc\nDjango[argon2]==5.0 ; python_version >= "3.10"  # via x\n',
    'requirements-a.txt': 'flask>=3\n', 'requirements-b.txt': '-r other.txt\n', 'requirements-c.txt': 'flask==3.*\n',
    'requirements-d.txt': '-e .\n', 'go.mod': 'module a\n',
  });
  const files = status(dir).dependencyFiles;
  const got = run(dir, 'copy', ...files.map((_, i) => String(i + 1))).out;
  for (const g of got.filter((x) => x.dir)) t.after(() => fs.rmSync(g.dir, { recursive: true, force: true }));
  assert.deepEqual(got.filter((x) => x.dir).map((x) => x.file), ['requirements.txt']);
  assert.match(got.find((x) => x.file === 'go.mod').reason, /OSV-Scanner/);
  for (const x of got.filter((g) => g.file.startsWith('requirements-'))) assert.match(x.reason, /not fully pinned/, x.file);
});

test('a manifest that is a link is not copied', (t) => {
  if (process.platform === 'win32') return t.skip('needs symlinks');
  const dir = project(t, { 'package-lock.json': '{}' });
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-out-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  write(outside, 'secret.json', '{"name":"leak"}');
  fs.symlinkSync(path.join(outside, 'secret.json'), path.join(dir, 'package.json'));
  const files = status(dir).dependencyFiles;
  const [got] = run(dir, 'copy', String(files.indexOf('package-lock.json') + 1)).out;
  assert.equal(got.dir, undefined);
  assert.match(got.reason, /not a regular file/);
});

test('a status or a file written another way still settles its finding', (t) => {
  const dir = project(t, { 'a.js': '1' });
  scanAll(dir);
  finding(dir, 'SEC-001', { Status: 'Open', Source: 'code', File: './a.js:1' });
  assert.deepEqual(actions(dir), { 'SEC-001': 'recheck' });
});

test('findings say which are disputed', (t) => {
  const dir = project(t, { 'a.js': '1' });
  finding(dir, 'SEC-001', { Status: 'open', Source: 'code', File: 'a.js:1' });
  finding(dir, 'SEC-002', { Status: 'open', Source: 'code', File: 'a.js:1' });
  fs.appendFileSync(path.join(dir, '.slashforge/security/findings/SEC-002.md'), '\n## Disputed\n\nSafe.\n');
  assert.deepEqual(run(dir, 'findings').out.map((f) => f.disputed), [false, true]);
});

test('source code that reads as binary is named, not only counted', (t) => {
  const dir = project(t, { 'a.js': 'x // \0', 'logo.png': '\0' });
  const s = status(dir);
  assert.deepEqual([s.notScanned.binary, s.notScanned.binaryCode], [2, ['a.js']]);
});

test('the guides run audits on a copy and settle rules before old findings', () => {
  const scan = fs.readFileSync(GUIDE, 'utf8');
  assert.match(scan, /copy <numbers>/);
  assert.match(scan, /never in the project/i);
  assert.doesNotMatch(scan, /Run each command in the file's own/);
  assert.match(scan, /done <batch>/);
  assert.ok(scan.indexOf('run `rules`') < scan.indexOf('run `findings`'), 'rules first');
  assert.match(scan, /unchecked/);
  const tools = fs.readFileSync(path.join(path.dirname(GUIDE), 'slashforge-workflow-scan-tools.md'), 'utf8');
  assert.match(tools, /disputed: true/);
  assert.doesNotMatch(scan + tools, /tmp>|`tmp`|gitleaks git/);
});

test('the guides cover the tools, the labels and the second check', () => {
  const { GUIDE_FILES } = require('../bin/install.js');
  assert.ok(GUIDE_FILES.includes('slashforge-workflow-scan-tools.md'));
  const scan = fs.readFileSync(GUIDE, 'utf8');
  const tools = fs.readFileSync(path.join(path.dirname(GUIDE), 'slashforge-workflow-scan-tools.md'), 'utf8');
  assert.match(scan, /slashforge-workflow-scan-tools\.md/);
  for (let n = 1; n <= 10; n += 1) assert.match(scan, new RegExp(`A${String(n).padStart(2, '0')}:2025`));
  for (const value of ['rule', 'rule and AI review', 'AI review', 'dependency audit', 'gitleaks', 'file check']) {
    assert.ok(tools.includes(`\`${value}\``), value);
  }
  for (const needed of ['`rules', '`deps', 'unsavedHits', '## Disputed', 'pipx install semgrep', 'brew install osv-scanner',
    'winget install Google.OSVScanner', 'brew install gitleaks', 'github.com/google/osv-scanner/releases', 'github.com/gitleaks/gitleaks/releases']) {
    assert.ok(tools.includes(needed), needed);
  }
});
