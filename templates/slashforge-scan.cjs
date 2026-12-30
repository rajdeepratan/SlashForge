#!/usr/bin/env node
'use strict';
// SlashForge scan record: which files /slashforge-security has reviewed.
// Usage: node slashforge-scan.cjs <status|take|done|reset|accept|findings|rules|copy|deps|history> [args]
// It stores content hashes, rule fingerprints and paths, never file contents.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const scanner = require('./slashforge-scan-tools.cjs');

const CHECKS_VERSION = 1;
const BATCH_FILES = 25;
const BATCH_BYTES = 150000;
const MAX_BYTES = 500000;
// The rule scan reads by program, so it takes files the review skips as too large.
const RULE_MAX_BYTES = 5000000;
const SKIP = ['.git', '.slashforge', 'node_modules', 'vendor', 'third_party', 'dist', '.next', 'coverage'];
const SKIP_WITHOUT_GIT = ['build', 'out', 'target', 'venv', '.venv', '__pycache__'];
const GENERATED = /(\.min\.(js|css)|\.map)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock|poetry\.lock|Pipfile\.lock|uv\.lock|Cargo\.lock|go\.sum|Gemfile\.lock|composer\.lock|gradle\.lockfile|packages\.lock\.json|mix\.lock|pubspec\.lock|Podfile\.lock|Package\.resolved|pdm\.lock|pylock\.toml|conan\.lock|renv\.lock)$/;
const MANIFEST = /(^|\/)(package\.json|deno\.jsonc?|requirements[^/]*\.txt|requirements\/[^/]+\.txt|pyproject\.toml|setup\.(py|cfg)|Pipfile|environment\.yml|Cargo\.toml|go\.mod|Gemfile|[^/]+\.gemspec|pom\.xml|build\.gradle(\.kts)?|build\.sbt|composer\.json|[^/]+\.(cs|fs|vb)proj|mix\.exs|pubspec\.yaml|Podfile|Package\.swift)$/;
const ENV_FILE = /(^|\/)(\.env(\.[^/]+)?|[^/]+\.env)$/;
const ENV_EXAMPLE = /(\.(example|sample|template|dist)|(^|[./])(example|sample|template)\.env)$/;
// The dependency files OSV-Scanner reads. An unpinned requirements file is left "not scanned".
const OSV_READS = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|Gemfile\.lock|go\.mod|requirements[^/]*\.txt|requirements\/[^/]+\.txt|composer\.lock|poetry\.lock|Pipfile\.lock|uv\.lock|pdm\.lock|pylock\.toml|gradle\.lockfile|pom\.xml|mix\.lock|pubspec\.lock|packages\.lock\.json|conan\.lock|renv\.lock|bun\.lock)$/;
// A file with one of these ends that reads as binary is named: it may still be run.
const SOURCE = /\.(c|cc|cjs|cpp|cs|go|h|html|java|js|json|jsx|kt|mjs|php|ps1|py|rb|rs|sh|sql|svelte|swift|tf|ts|tsx|vue|xml|ya?ml)$/i;
const isEnv = (file) => ENV_FILE.test(file) && !ENV_EXAMPLE.test(file);

const die = (code, message) => { console.error(`slashforge-scan: ${message}`); process.exit(code); };
const print = (value) => console.log(JSON.stringify(value, null, 2));

// Relative PATH entries are skipped, so a program in the current folder is not run for want of one.
function find(name, allowed = () => true) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  for (const dir of (process.env.PATH || '').split(path.delimiter).filter((d) => path.isAbsolute(d))) {
    const file = path.join(dir, exe);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile() && allowed(file)) return file;
    } catch { /* not in this folder */ }
  }
  return null;
}

let GIT;
// The real, native form: on Windows git prints forward slashes and a shell can give short names.
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };
// A project's git settings can name a program for git to run while listing files.
const SAFE_GIT = ['-c', 'core.fsmonitor=false'];
const git = (cwd, args) => execFileSync(GIT, [...SAFE_GIT, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

// "No git" means no .git at or above the folder. A repository git cannot read is an error,
// or the record would be written where nothing ignores it.
function context() {
  let dir = process.cwd();
  while (!fs.existsSync(path.join(dir, '.git'))) {
    if (path.dirname(dir) === dir) return { git: false, root: real(process.cwd()) };
    dir = path.dirname(dir);
  }
  GIT = find('git', outside(dir));
  if (!GIT) die(2, 'this is a git repository, but git was not found on PATH');
  try {
    return { git: true, root: real(git(process.cwd(), ['rev-parse', '--show-toplevel']).trim()) };
  } catch (error) {
    return die(2, `git failed: ${String(error.stderr || error.message).trim()}`);
  }
}

let ctx;
let STATE;
let RECORD;
let RULES;
let FINDINGS;

function locate() {
  ctx = context();
  STATE = path.join(ctx.root, '.slashforge', 'security');
  RECORD = path.join(STATE, 'record.json');
  RULES = path.join(STATE, 'rules.json');
  FINDINGS = path.join(STATE, 'findings');
}

// A program that sits inside the project came with it, so it is not run.
function outside(dir) {
  const roots = [dir, real(dir)].map((root) => `${root}${path.sep}`);
  return (file) => [file, real(file)].every((p) => !roots.some((root) => p.startsWith(root)));
}
const tool = (name) => find(name, outside(ctx.root));

// A link in the state folder would let a repository write anywhere on the machine.
function refuseLinks() {
  const paths = [path.join(ctx.root, '.slashforge'), path.join(ctx.root, '.slashforge', 'npm-audit.json'), STATE, RECORD, `${RECORD}.tmp`, RULES, `${RULES}.tmp`, FINDINGS];
  const stat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
  if (stat(FINDINGS)?.isDirectory()) paths.push(...fs.readdirSync(FINDINGS).map((n) => path.join(FINDINGS, n)));
  const link = paths.find((p) => stat(p)?.isSymbolicLink());
  if (link) die(3, `${path.relative(ctx.root, link)} is a symbolic link; delete it before scanning`);
}

// State that came with the repository could hide files from the scan or accept its own holes.
const committed = () => (ctx.git ? git(ctx.root, ['ls-files', '-z', '--', ':(icase).slashforge']).toLowerCase().split('\0') : []);
const isTracked = () => committed().some((name) => name === '.slashforge' || name === '.slashforge/security' || name.startsWith('.slashforge/security/'));

// Everything the scan writes, since a rule can cover one of these and not another.
const WRITTEN = ['security/record.json', 'security/record.json.tmp', 'security/rules.json', 'security/rules.json.tmp', 'security/findings/SEC-001.md', 'npm-audit.json'];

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
  const run = spawnSync(GIT, [...SAFE_GIT, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: ctx.root, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: 'C' } });
  if (run.status !== 0) die(2, `git failed: ${String(run.stderr || run.error).trim()}`);
  for (const [, dir] of run.stderr.matchAll(/could not open directory '(.+?)'/g)) unreadable.push(dir);
  return run.stdout.split('\0').filter(Boolean);
}

function inventory() {
  const skip = new Set(ctx.git ? SKIP : [...SKIP, ...SKIP_WITHOUT_GIT]);
  const skipped = new Set();
  const notScanned = { generated: 0, binary: 0, large: [], unreadable: [], binaryCode: [] };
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
        if (!isBinary(file)) files.push(file);
        else {
          notScanned.binary += 1;
          if (SOURCE.test(file)) notScanned.binaryCode.push(file);
        }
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

function writeState(file, value) {
  fs.mkdirSync(STATE, { recursive: true });
  fs.rmSync(`${file}.tmp`, { force: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
  fs.renameSync(`${file}.tmp`, file);
}
const save = (record) => writeState(RECORD, record);

// What the latest rule scan found. `checked`: files it read without error. `partial`: files with hits
// that it did not read whole, where a missing match says nothing.
function readRules() {
  const lists = (value) => Object.fromEntries(Object.entries(value || {}).filter(([, prints]) => Array.isArray(prints)));
  try {
    const value = JSON.parse(fs.readFileSync(RULES, 'utf8'));
    return { checked: lists(value.checked), partial: lists(value.partial) };
  } catch {
    return { checked: {}, partial: {} };
  }
}
function saveRules(matched) {
  if (isTracked() || !isIgnored()) return;
  if (matched) writeState(RULES, matched);
  else fs.rmSync(RULES, { force: true });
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
  return path.relative(ctx.root, real(path.resolve(real(process.cwd()), args[i + 1]))).split(path.sep).join('/');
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
    gitleaks: Boolean(tool('gitleaks')),
    semgrep: Boolean(tool('semgrep')),
    osvScanner: Boolean(tool('osv-scanner')),
    platform: process.platform,
    unsavedHits: tracked || !isIgnored() ? [] : unsavedHits(),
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
  // Each take replaces the list, so done must name the batch it read.
  record.batch = crypto.randomBytes(4).toString('hex');
  record.handed = batch.map((file) => ({ path: file, hash: hash(file) }));
  record.unfinished = record.unfinished.filter((file) => !batch.includes(file));
  save(record);
  print({ batch: record.batch, files: batch.map((file, i) => ({ n: i + 1, path: file })), remaining: pool.length - batch.length });
}

// Numbers, not names: a file name from the project never reaches a shell.
function done([batch, ...which]) {
  if (!which.length) die(2, 'done needs the batch from the last take, then numbers from it, or all');
  requireIgnored();
  const { record } = load();
  if (batch !== record.batch) die(2, 'that batch was replaced by another take: take again');
  const numbers = which[0] === 'all' ? record.handed.flatMap((h, i) => (h ? [i + 1] : [])) : which.map(Number);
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
const statusOf = (text) => field(text, 'Status').toLowerCase();
const isLive = (status) => status === 'open' || status === 'accepted';

// The path in a "File:" line written as path, path:line or path:from-to, or null when it
// is not a path inside the project.
function findingFile(text) {
  const [, file = ''] = field(text, 'File').match(/^(.+?)(?::\d+(?:-\d+)?)?$/) || [];
  // On Windows a backslash separates folders too, so it must not hide a '..'.
  const clean = (process.platform === 'win32' ? file.split('\\').join('/') : file).replace(/^(\.\/)+/, '');
  return clean && !path.isAbsolute(clean) && !clean.split('/').includes('..') ? clean : null;
}

// A comma-separated field: a finding can list several rules.
const listed = (text, name) => field(text, name).split(',').map((s) => s.trim()).filter(Boolean);

function readFindings() {
  if (!fs.existsSync(FINDINGS)) return [];
  return fs.readdirSync(FINDINGS, { withFileTypes: true })
    .filter((e) => e.isFile() && /^SEC-\d+\.md$/.test(e.name)).map((e) => e.name).sort()
    .map((name) => ({ id: name.slice(0, -3), text: fs.readFileSync(path.join(FINDINGS, name), 'utf8') }));
}

// Which finding lists each rule fingerprint, an open or accepted one before a settled one.
function savedPrints() {
  const saved = new Map();
  for (const { id, text } of readFindings()) {
    const status = statusOf(text);
    for (const print of listed(text, 'Fingerprint')) {
      if (!saved.has(print) || isLive(status)) saved.set(print, { id, status });
    }
  }
  return saved;
}

// true: a rule still matches. false: the file was checked and it does not. null: not known.
function stillMatches(text, { checked, partial }) {
  const file = findingFile(text);
  if (!listed(text, 'Rule').length || !file) return null;
  const prints = [checked, partial].flatMap((list) => (Object.hasOwn(list, file) ? list[file] : []));
  if (listed(text, 'Fingerprint').some((p) => prints.includes(p))) return true;
  return Object.hasOwn(checked, file) ? false : null;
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
function action(text, record, rules) {
  const [status, source] = [statusOf(text), field(text, 'Source')];
  const matched = stillMatches(text, rules);
  const file = findingFile(text);
  const exists = Boolean(file) && isFile(file);
  // While a rule matches, its finding cannot be called fixed; only the user's accept quiets it.
  if (status !== 'accepted' && exists && matched === true) return 'matched';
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
  if (exists && source === 'dependency') return 'audit';
  // A rule finding is not settled by a scan that did not check its file.
  if (exists) return listed(text, 'Rule').length && matched === null ? 'unchecked' : 'recheck';
  return known(record, file, source) ? 'close' : 'badfile';
}

function findings() {
  requireTrusted();
  if (!fs.existsSync(FINDINGS)) return print([]);
  const { record } = load();
  const matched = readRules();
  print(readFindings().map(({ id, text }) => ({
    id, severity: field(text, 'Severity'), status: statusOf(text), source: field(text, 'Source'), file: findingFile(text) || field(text, 'File'),
    foundBy: field(text, 'Found by'), rules: listed(text, 'Rule'), matched: stillMatches(text, matched),
    advisory: field(text, 'Advisory'), fingerprint: field(text, 'Fingerprint'), disputed: /^## Disputed/m.test(text), action: action(text, record, matched),
  })));
}

// Runs Semgrep over every file in scope, reviewed or not. It is not a review, so covers nothing.
function rules(args) {
  const failed = (reason) => { saveRules(null); print({ ran: false, reason, hits: [] }); };
  const bin = tool('semgrep');
  if (!bin) return failed('Semgrep is not installed');
  const inv = inventory();
  const large = inv.notScanned.large.filter((f) => fs.statSync(path.join(ctx.root, f)).size <= RULE_MAX_BYTES);
  const files = [...inv.files, ...large].filter(under(scope(args)));
  const names = new Map(files.map((f) => [path.join(ctx.root, f), f]));
  const run = scanner.semgrep(bin, [...names.keys()]);
  if (!run.ran) return failed(run.reason);
  const results = run.report.results.filter((r) => names.has(r.path)).map((r) => ({ ...r, path: names.get(r.path) }));
  const text = new Map();
  const linesOf = (file) => {
    if (!text.has(file)) text.set(file, fs.readFileSync(path.join(ctx.root, file), 'utf8').split('\n'));
    return text.get(file);
  };
  const hits = scanner.readSemgrep({ results }, linesOf);
  const checked = new Set([...names].filter(([at]) => run.scanned.has(at) && !run.failed.has(at)).map(([, file]) => file));
  const matched = { checked: Object.fromEntries([...checked].map((file) => [file, []])), partial: {} };
  for (const hit of hits) {
    const list = checked.has(hit.file) ? matched.checked : matched.partial;
    (list[hit.file] ||= []).push(...hit.fingerprints);
  }
  saveRules(matched);
  // Findings that came with the repository are not the user's, so no hit is matched to them.
  const saved = isTracked() || !isIgnored() ? new Map() : savedPrints();
  const findingOf = (hit) => {
    const all = hit.fingerprints.map((p) => saved.get(p)).filter(Boolean);
    const found = all.find((f) => isLive(f.status)) || all[0];
    return { finding: found?.id || null, status: found?.status || null };
  };
  print({
    ran: true, version: run.version, scanned: checked.size, notChecked: files.filter((f) => !checked.has(f)), errors: run.failed.size,
    hits: hits.map((hit) => ({ ...hit, ...findingOf(hit) })),
  });
}

// Numbers into status's dependencyFiles, so a file name never reaches a shell.
function dependencyFiles(command, args) {
  if (!args.length) die(2, `${command} needs numbers counted from 1 in status dependencyFiles`);
  const files = inventory().dependencyFiles;
  return args.map((n) => files[Number(n) - 1] ?? die(2, `${n} is not in dependencyFiles`));
}

// A folder per file for its ecosystem's audit tool to run in, so none runs in the project.
function copy(args) {
  print(dependencyFiles('copy', args).map((file) => ({ file, ...scanner.auditFolder(ctx.root, file) })));
}

function deps(args) {
  const picked = dependencyFiles('deps', args);
  const bin = tool('osv-scanner');
  print(picked.map((file) => {
    const not = (reason) => ({ file, ran: false, reason, vulns: [] });
    if (!OSV_READS.test(file)) return not('OSV-Scanner does not read this file');
    if (!bin) return not('OSV-Scanner is not installed');
    const made = scanner.copy(ctx.root, file);
    if (!made.dir) return not(made.reason);
    try {
      return { file, ...scanner.osv(bin, path.join(made.dir, made.name)) };
    } finally {
      fs.rmSync(made.dir, { recursive: true, force: true });
    }
  }));
}

// A hit no open or accepted finding lists. The report waits until there are none.
function unsavedHits() {
  const saved = savedPrints();
  const { checked, partial } = readRules();
  return [...Object.entries(checked), ...Object.entries(partial)].flatMap(([file, prints]) => prints
    .filter((p) => !isLive(saved.get(p)?.status))
    .map((fingerprint) => ({ file, fingerprint, finding: saved.get(fingerprint)?.id || null })));
}

// Runs gitleaks itself: its report can hold the secret, so the model sees only where each leak is.
function history() {
  const not = (reason) => print({ ran: false, reason, leaks: [] });
  if (!ctx.git) return not('not a git repository');
  const bin = tool('gitleaks');
  if (!bin) return not('gitleaks is not installed');
  print(scanner.gitleaks(bin, path.resolve(ctx.root, git(ctx.root, ['rev-parse', '--git-common-dir']).trim())));
}

function main([command, ...args]) {
  const commands = { status, take, done, reset, accept, findings, rules, copy, deps, history };
  if (!Object.hasOwn(commands, command)) die(2, 'usage: slashforge-scan.cjs <status|take|done|reset|accept|findings|rules|copy|deps|history>');
  locate();
  refuseLinks();
  commands[command](args);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { CHECKS_VERSION };
