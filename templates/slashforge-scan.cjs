#!/usr/bin/env node
'use strict';
// SlashForge scan record: which files /slashforge-security has reviewed.
// Usage: node slashforge-scan.cjs <status|take|done|reset|accept|findings|tmp|history> [args]
// It stores content hashes and paths, never file contents.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');

const CHECKS_VERSION = 1;
const BATCH_FILES = 25;
const BATCH_BYTES = 150000;
const MAX_BYTES = 500000;
const SKIP = ['.git', '.slashforge', 'node_modules', 'vendor', 'third_party', 'dist', '.next', 'coverage'];
const SKIP_WITHOUT_GIT = ['build', 'out', 'target', 'venv', '.venv', '__pycache__'];
const GENERATED = /(\.min\.(js|css)|\.map)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock|poetry\.lock|Pipfile\.lock|uv\.lock|Cargo\.lock|go\.sum|Gemfile\.lock|composer\.lock|gradle\.lockfile|packages\.lock\.json|mix\.lock|pubspec\.lock|Podfile\.lock|Package\.resolved)$/;
const MANIFEST = /(^|\/)(package\.json|deno\.jsonc?|requirements[^/]*\.txt|requirements\/[^/]+\.txt|pyproject\.toml|setup\.(py|cfg)|Pipfile|environment\.yml|Cargo\.toml|go\.mod|Gemfile|[^/]+\.gemspec|pom\.xml|build\.gradle(\.kts)?|build\.sbt|composer\.json|[^/]+\.(cs|fs|vb)proj|mix\.exs|pubspec\.yaml|Podfile|Package\.swift)$/;
const ENV_FILE = /(^|\/)(\.env(\.[^/]+)?|[^/]+\.env)$/;
const ENV_EXAMPLE = /(\.(example|sample|template|dist)|(^|[./])(example|sample|template)\.env)$/;
const isEnv = (file) => ENV_FILE.test(file) && !ENV_EXAMPLE.test(file);

const die = (code, message) => { console.error(`slashforge-scan: ${message}`); process.exit(code); };
const print = (value) => console.log(JSON.stringify(value, null, 2));

// Relative PATH entries are skipped, so a program in the current folder is not run for want of one.
function find(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  for (const dir of (process.env.PATH || '').split(path.delimiter).filter((d) => path.isAbsolute(d))) {
    const file = path.join(dir, exe);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile()) return file;
    } catch { /* not in this folder */ }
  }
  return null;
}

const GIT = find('git');
const git = (cwd, args) => execFileSync(GIT, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

// "No git" means no .git at or above the folder. A repository git cannot read is an error,
// or the record would be written where nothing ignores it.
function context() {
  let dir = process.cwd();
  while (!fs.existsSync(path.join(dir, '.git'))) {
    if (path.dirname(dir) === dir) return { git: false, root: process.cwd() };
    dir = path.dirname(dir);
  }
  if (!GIT) die(2, 'this is a git repository, but git was not found on PATH');
  try {
    return { git: true, root: git(process.cwd(), ['rev-parse', '--show-toplevel']).trim() };
  } catch (error) {
    return die(2, `git failed: ${String(error.stderr || error.message).trim()}`);
  }
}

let ctx;
let STATE;
let RECORD;
let FINDINGS;

function locate() {
  ctx = context();
  STATE = path.join(ctx.root, '.slashforge', 'security');
  RECORD = path.join(STATE, 'record.json');
  FINDINGS = path.join(STATE, 'findings');
}

// A link in the state folder would let a repository write anywhere on the machine.
function refuseLinks() {
  const paths = [path.join(ctx.root, '.slashforge'), path.join(ctx.root, '.slashforge', 'npm-audit.json'), STATE, RECORD, `${RECORD}.tmp`, FINDINGS];
  const stat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
  if (stat(FINDINGS)?.isDirectory()) paths.push(...fs.readdirSync(FINDINGS).map((n) => path.join(FINDINGS, n)));
  const link = paths.find((p) => stat(p)?.isSymbolicLink());
  if (link) die(3, `${path.relative(ctx.root, link)} is a symbolic link; delete it before scanning`);
}

// State that came with the repository could hide files from the scan or accept its own holes.
const committed = () => (ctx.git ? git(ctx.root, ['ls-files', '-z', '--', ':(icase).slashforge']).toLowerCase().split('\0') : []);
const isTracked = () => committed().some((name) => name === '.slashforge' || name === '.slashforge/security' || name.startsWith('.slashforge/security/'));

// Everything the scan writes, since a rule can cover one of these and not another.
const WRITTEN = ['security/record.json', 'security/record.json.tmp', 'security/findings/SEC-001.md', 'npm-audit.json'];

function isIgnored() {
  if (!ctx.git) return true;
  return WRITTEN.every((file) => {
    try {
      git(ctx.root, ['check-ignore', '--no-index', '-q', `.slashforge/${file}`]);
      return true;
    } catch {
      return false;
    }
  });
}

function requireTrusted() {
  if (isTracked()) die(3, '.slashforge/security is committed to git, so it cannot be trusted: untrack it with git rm -r --cached and delete .slashforge/security');
}
function requireIgnored() {
  requireTrusted();
  if (!isIgnored()) die(3, '.slashforge/ is not ignored by git; add it to .gitignore');
}
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ctx.root, file))).digest('hex');
const tryHash = (file) => { try { return hash(file); } catch { return null; } };
const isFile = (file) => { try { return fs.lstatSync(path.join(ctx.root, file)).isFile(); } catch { return false; } };
// A file that cannot be reached is not a deleted one.
function unreachable(file) {
  try {
    fs.lstatSync(path.join(ctx.root, file));
    return false;
  } catch (error) {
    return error.code !== 'ENOENT' && error.code !== 'ENOTDIR';
  }
}

function isBinary(file) {
  const fd = fs.openSync(path.join(ctx.root, file), 'r');
  const head = Buffer.alloc(8000);
  const size = fs.readSync(fd, head, 0, head.length, 0);
  fs.closeSync(fd);
  return head.subarray(0, size).includes(0);
}

function walk(dir, skip, skipped, unreadable, out) {
  let entries;
  try {
    entries = fs.readdirSync(path.join(ctx.root, dir), { withFileTypes: true });
  } catch (error) {
    if (!dir) throw error;
    unreadable.push(`${dir}/`);
    return out;
  }
  for (const entry of entries) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (!entry.isDirectory()) out.push(rel);
    else if (skip.has(entry.name)) skipped.add(rel);
    else walk(rel, skip, skipped, unreadable, out);
  }
  return out;
}

function gitFiles(unreadable) {
  const run = spawnSync(GIT, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: ctx.root, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: 'C' } });
  if (run.status !== 0) die(2, `git failed: ${String(run.stderr || run.error).trim()}`);
  for (const [, dir] of run.stderr.matchAll(/could not open directory '(.+?)'/g)) unreadable.push(dir);
  return run.stdout.split('\0').filter(Boolean);
}

function inventory() {
  const skip = new Set(ctx.git ? SKIP : [...SKIP, ...SKIP_WITHOUT_GIT]);
  const skipped = new Set();
  const notScanned = { generated: 0, binary: 0, large: [], unreadable: [] };
  const listed = ctx.git ? gitFiles(notScanned.unreadable) : walk('', skip, skipped, notScanned.unreadable, []);
  const files = [];
  const envFiles = [];
  const dependencyFiles = [];
  for (const file of [...new Set(listed)].sort()) {
    const parts = file.split('/');
    const at = parts.slice(0, -1).findIndex((p) => skip.has(p));
    if (at >= 0) { skipped.add(parts.slice(0, at + 1).join('/')); continue; }
    let stat;
    try {
      stat = fs.lstatSync(path.join(ctx.root, file));
    } catch (error) {
      if (error.code !== 'ENOENT') notScanned.unreadable.push(file);
      continue;
    }
    // A submodule or a repository inside this one lists as a folder.
    if (stat.isDirectory()) skipped.add(file.replace(/\/$/, ''));
    if (!stat.isFile()) continue;
    if (LOCKFILE.test(file) || MANIFEST.test(file)) dependencyFiles.push(file);
    if (isEnv(file)) envFiles.push(file);
    else if (LOCKFILE.test(file)) continue;
    else if (GENERATED.test(file)) notScanned.generated += 1;
    else if (stat.size > MAX_BYTES) notScanned.large.push(file);
    else {
      try {
        if (isBinary(file)) notScanned.binary += 1;
        else files.push(file);
      } catch {
        notScanned.unreadable.push(file);
      }
    }
  }
  return { files, envFiles, dependencyFiles, notScanned, skipped: [...skipped].sort() };
}

function load() {
  const empty = () => ({ version: 1, checks: CHECKS_VERSION, files: {}, handed: [], unfinished: [] });
  const list = (value) => (Array.isArray(value) ? value : []);
  if (!fs.existsSync(RECORD)) return { state: 'none', record: empty() };
  try {
    const record = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
    if (record.version !== 1 || typeof record.files !== 'object' || !record.files) throw new Error('shape');
    return { state: 'ok', record: { ...record, handed: list(record.handed), unfinished: list(record.unfinished) } };
  } catch {
    return { state: 'damaged', record: empty() };
  }
}

function save(record) {
  fs.mkdirSync(STATE, { recursive: true });
  fs.rmSync(`${RECORD}.tmp`, { force: true });
  fs.writeFileSync(`${RECORD}.tmp`, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
  fs.renameSync(`${RECORD}.tmp`, RECORD);
}

function classify(files, record) {
  const groups = { covered: [], changed: [], new: [], uncovered: [] };
  for (const file of files) {
    if (!Object.hasOwn(record.files, file)) groups.new.push(file);
    else if (record.files[file] === null) groups.uncovered.push(file);
    else groups[record.files[file] === hash(file) ? 'covered' : 'changed'].push(file);
  }
  return groups;
}

// The --path value relative to the project root, or '' for everything.
function scope(args) {
  const i = args.indexOf('--path');
  if (i < 0) return '';
  if (!args[i + 1]) die(2, '--path needs a value');
  return path.relative(ctx.root, path.resolve(process.cwd(), args[i + 1])).split(path.sep).join('/');
}
const under = (dir) => (file) => !dir || file === dir || file.startsWith(`${dir}/`);

// A record with no files yet lists everything as pending, so a partial first run knows what is left.
function register(record, files) {
  if (!Object.keys(record.files).length) for (const file of files) record.files[file] = null;
  const present = new Set(files);
  const gone = new Set(record.gone);
  for (const file of Object.keys(record.files)) {
    if (present.has(file)) continue;
    delete record.files[file];
    gone.add(file);
  }
  for (const file of record.unfinished) if (!present.has(file)) gone.add(file);
  record.unfinished = record.unfinished.filter((file) => present.has(file));
  // Remembered so a finding in a deleted file can still be told from a mistyped one.
  record.gone = [...gone].filter((f) => !present.has(f)).sort();
}

function status(args) {
  const tracked = isTracked();
  const { state, record } = tracked ? { state: 'tracked', record: { files: {} } } : load();
  const inv = inventory();
  const inScope = under(scope(args));
  const groups = classify(inv.files.filter(inScope), record);
  // A file that is only too large or unreadable now is still there.
  const present = new Set([...inv.files, ...inv.notScanned.large, ...inv.notScanned.unreadable]);
  print({
    root: ctx.root,
    ...(args.includes('--path') ? { matched: inv.files.filter(inScope).length } : {}),
    notScanned: inv.notScanned,
    record: state,
    auditTracked: committed().includes('.slashforge/npm-audit.json'),
    checks: state === 'ok' && record.checks !== CHECKS_VERSION ? 'changed' : 'current',
    git: ctx.git,
    ignored: isIgnored(),
    gitleaks: Boolean(find('gitleaks')),
    counts: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])),
    ...(args.includes('--list') ? groups : {}),
    deleted: Object.keys(record.files).filter((f) => !present.has(f)).sort(),
    envFiles: inv.envFiles,
    dependencyFiles: inv.dependencyFiles,
    skipped: inv.skipped,
  });
}

function take(args) {
  const group = args[0];
  if (!['recent', 'older', 'all'].includes(group)) die(2, 'take needs recent, older or all');
  requireIgnored();
  const { record } = load();
  const { files } = inventory();
  // Files handed out and never marked wait in a queue, longest-waiting first, so they cannot hold up the rest.
  const unmarked = record.handed.filter(Boolean).map((h) => h.path);
  record.unfinished = [...record.unfinished.filter((f) => !unmarked.includes(f)), ...unmarked];
  register(record, files);
  const g = classify(files, record);
  const pool = { recent: [...g.changed, ...g.new], older: g.uncovered, all: [...g.changed, ...g.new, ...g.uncovered] }[group]
    .filter(under(scope(args))).sort();
  const turn = new Map(record.unfinished.map((file, i) => [file, i]));
  pool.sort((a, b) => (turn.get(a) ?? -1) - (turn.get(b) ?? -1));
  const batch = [];
  let bytes = 0;
  for (const file of pool) {
    const size = fs.statSync(path.join(ctx.root, file)).size;
    if (batch.length && (batch.length >= BATCH_FILES || bytes + size > BATCH_BYTES)) break;
    batch.push(file);
    bytes += size;
  }
  // Each take replaces the list, so a number always means a file of the latest batch.
  record.handed = batch.map((file) => ({ path: file, hash: hash(file) }));
  record.unfinished = record.unfinished.filter((file) => !batch.includes(file));
  save(record);
  print({ files: batch.map((file, i) => ({ n: i + 1, path: file })), remaining: pool.length - batch.length });
}

// Numbers, not names: a file name from the project never reaches a shell.
function done(args) {
  if (!args.length) die(2, 'done needs numbers from the last take, or all');
  requireIgnored();
  const { record } = load();
  const numbers = args[0] === 'all' ? record.handed.flatMap((h, i) => (h ? [i + 1] : [])) : args.map(Number);
  for (const n of numbers) {
    const item = record.handed[n - 1];
    if (!item) die(2, `${n} was not handed out`);
    record.files[item.path] = item.hash;
    record.handed[n - 1] = null;
  }
  save(record);
  print({ reviewed: numbers.length });
}

function reset(args) {
  requireIgnored();
  const { record } = load();
  const { files } = inventory();
  register(record, files);
  const dir = scope(args);
  for (const file of Object.keys(record.files).filter(under(dir))) record.files[file] = null;
  // Only a whole-project rescan clears "the checks changed".
  if (!dir) record.checks = CHECKS_VERSION;
  save(record);
  print({ reset: true });
}

const field = (text, name) => (text.match(new RegExp(`^- ${name}: (.*)$`, 'm')) || [])[1]?.trim() || '';

// The path in a "File:" line written as path, path:line or path:from-to, or null when it
// is not a path inside the project.
function findingFile(text) {
  const [, file = ''] = field(text, 'File').match(/^(.+?)(?::\d+(?:-\d+)?)?$/) || [];
  return file && !path.isAbsolute(file) && !file.split('/').includes('..') ? file : null;
}

// A file the scan has seen. A File line naming none of these is mistyped, not deleted.
function known(record, file, source) {
  return Object.hasOwn(record.files, file) || Boolean(record.gone?.includes(file))
    || record.handed.some((h) => h?.path === file) || Boolean(record.unfinished?.includes(file))
    || (source === 'dependency' && (LOCKFILE.test(file) || MANIFEST.test(file)));
}

function accept(args) {
  requireIgnored();
  if (!/^SEC-\d+$/.test(args[0] || '')) die(2, 'accept needs a finding id such as SEC-001');
  const target = path.join(FINDINGS, `${args[0]}.md`);
  if (!fs.existsSync(target)) die(2, `${args[0]} not found`);
  const content = fs.readFileSync(target, 'utf8');
  const file = findingFile(content);
  let stamp = '';
  if (field(content, 'Source') === 'code') {
    if (!file || !isFile(file)) die(2, `${args[0]}: its File line names no file; write it as path:line first`);
    const digest = tryHash(file);
    if (!digest) die(2, `${args[0]}: ${file} cannot be read, so it cannot be accepted`);
    stamp = `\n- Accepted at: ${digest}`;
  }
  const text = content.replace(/^- Accepted at: .*\n/m, '');
  fs.writeFileSync(target, text.replace(/^- Status: .*$/m, `- Status: accepted${stamp}`));
  print({ accepted: args[0] });
}

// What settles a finding: reading the code, an audit, the env file list or the user.
function action(text, record) {
  const [status, source] = [field(text, 'Status'), field(text, 'Source')];
  const file = findingFile(text);
  const exists = Boolean(file) && isFile(file);
  if (status.startsWith('closed')) {
    if (!exists) return 'none';
  } else if (status === 'accepted') {
    if (source !== 'code' || !exists) return 'none';
    const digest = tryHash(file);
    if (!digest || field(text, 'Accepted at') === digest) return 'none';
  } else if (status !== 'open') return 'none';
  if (source === 'history') return 'rotate';
  if (!file) return 'badfile';
  if (unreachable(file)) return 'none';
  if (source === 'code' && isEnv(file)) return 'env';
  if (exists) return source === 'dependency' ? 'audit' : 'recheck';
  return known(record, file, source) ? 'close' : 'badfile';
}

function findings() {
  requireTrusted();
  if (!fs.existsSync(FINDINGS)) return print([]);
  const { record } = load();
  print(fs.readdirSync(FINDINGS).filter((n) => /^SEC-\d+\.md$/.test(n)).sort().map((name) => {
    const text = fs.readFileSync(path.join(FINDINGS, name), 'utf8');
    return { id: name.slice(0, -3), severity: field(text, 'Severity'), status: field(text, 'Status'), source: field(text, 'Source'), file: findingFile(text) || field(text, 'File'), advisory: field(text, 'Advisory'), fingerprint: field(text, 'Fingerprint'), action: action(text, record) };
  }));
}

const TMP_PREFIX = 'slashforge-scan-';

function tmp() {
  print({ dir: fs.mkdtempSync(path.join(os.tmpdir(), TMP_PREFIX)) });
}

// A gitleaks report can hold the secret itself, so the model reads only this output.
function history(args) {
  const report = args[0] ? path.resolve(args[0]) : '';
  // It deletes what it reads, so it reads only from a folder tmp made.
  if (!path.basename(path.dirname(report)).startsWith(TMP_PREFIX)) die(2, 'history reads a report from the folder tmp printed');
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(report, 'utf8')).map((r) => ({
      rule: r.RuleID, file: r.File, line: r.StartLine, commit: r.Commit,
      fingerprint: r.Fingerprint || `${r.Commit}:${r.File}:${r.RuleID}:${r.StartLine}`,
    }));
  } catch {
    rows = null;
  }
  fs.rmSync(report, { force: true });
  if (!rows) die(2, 'no readable gitleaks report: history not scanned');
  print(rows);
}

function main([command, ...args]) {
  const commands = { status, take, done, reset, accept, findings, tmp, history };
  if (!Object.hasOwn(commands, command)) die(2, 'usage: slashforge-scan.cjs <status|take|done|reset|accept|findings|tmp|history>');
  // tmp and history work outside the project, and must work when its state is refused.
  if (command !== 'tmp' && command !== 'history') {
    locate();
    refuseLinks();
  }
  commands[command](args);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { CHECKS_VERSION };
