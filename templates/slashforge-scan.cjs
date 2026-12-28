#!/usr/bin/env node
'use strict';
// SlashForge scan record: which files /slashforge-security has reviewed.
// Usage: node slashforge-scan.cjs <status|take|done|reset|accept|findings|tmp|history> [args]
// It stores content hashes and paths, never file contents.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const CHECKS_VERSION = 1;
const BATCH_FILES = 25;
const BATCH_BYTES = 150000;
const SKIP = ['.git', '.slashforge', 'node_modules', 'vendor', 'third_party', 'dist', '.next', 'coverage'];
const SKIP_WITHOUT_GIT = ['build', 'out', 'target', 'venv', '.venv', '__pycache__'];
const GENERATED = /(\.min\.(js|css)|\.map)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Pipfile\.lock|Cargo\.lock|go\.sum|Gemfile\.lock|composer\.lock)$/;
const MANIFEST = /(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|Pipfile|Cargo\.toml|go\.mod|Gemfile|pom\.xml|build\.gradle(\.kts)?|composer\.json)$/;
const ENV_FILE = /(^|\/)\.env(\.[^/]+)?$/;
const ENV_EXAMPLE = /\.(example|sample|template|dist)$/;

const die = (code, message) => { console.error(`slashforge-scan: ${message}`); process.exit(code); };
const print = (value) => console.log(JSON.stringify(value, null, 2));
const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });

function context() {
  try {
    return { git: true, root: git(process.cwd(), ['rev-parse', '--show-toplevel']).trim() };
  } catch {
    return { git: false, root: process.cwd() };
  }
}

const ctx = context();
const STATE = path.join(ctx.root, '.slashforge', 'security');
const RECORD = path.join(STATE, 'record.json');
const FINDINGS = path.join(STATE, 'findings');

function isIgnored() {
  if (!ctx.git) return true;
  try {
    git(ctx.root, ['check-ignore', '-q', '.slashforge/security/record.json']);
    return true;
  } catch {
    return false;
  }
}

const requireIgnored = () => { if (!isIgnored()) die(3, '.slashforge/ is not ignored by git; add it to .gitignore'); };
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ctx.root, file))).digest('hex');
const isFile = (file) => { try { return fs.lstatSync(path.join(ctx.root, file)).isFile(); } catch { return false; } };

function isBinary(file) {
  const fd = fs.openSync(path.join(ctx.root, file), 'r');
  const head = Buffer.alloc(8000);
  const size = fs.readSync(fd, head, 0, head.length, 0);
  fs.closeSync(fd);
  return head.subarray(0, size).includes(0);
}

function walk(dir, skip, skipped, out) {
  for (const entry of fs.readdirSync(path.join(ctx.root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (!entry.isDirectory()) out.push(rel);
    else if (skip.has(entry.name)) skipped.add(rel);
    else walk(rel, skip, skipped, out);
  }
  return out;
}

function inventory() {
  const skip = new Set(ctx.git ? SKIP : [...SKIP, ...SKIP_WITHOUT_GIT]);
  const skipped = new Set();
  const listed = ctx.git
    ? git(ctx.root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean)
    : walk('', skip, skipped, []);
  const files = [];
  const envFiles = [];
  const dependencyFiles = [];
  const notScanned = { generated: 0, binary: 0 };
  for (const file of [...new Set(listed)].sort()) {
    const parts = file.split('/');
    const at = parts.slice(0, -1).findIndex((p) => skip.has(p));
    if (at >= 0) { skipped.add(parts.slice(0, at + 1).join('/')); continue; }
    if (!isFile(file)) continue;
    if (LOCKFILE.test(file) || MANIFEST.test(file)) dependencyFiles.push(file);
    if (ENV_FILE.test(file) && !ENV_EXAMPLE.test(file)) envFiles.push(file);
    else if (LOCKFILE.test(file)) continue;
    else if (GENERATED.test(file)) notScanned.generated += 1;
    else if (isBinary(file)) notScanned.binary += 1;
    else files.push(file);
  }
  return { files, envFiles, dependencyFiles, notScanned, skipped: [...skipped].sort() };
}

function load() {
  const empty = () => ({ version: 1, checks: CHECKS_VERSION, files: {}, handed: [] });
  if (!fs.existsSync(RECORD)) return { state: 'none', record: empty() };
  try {
    const record = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
    if (record.version !== 1 || typeof record.files !== 'object' || !record.files) throw new Error('shape');
    return { state: 'ok', record: { ...record, handed: Array.isArray(record.handed) ? record.handed : [] } };
  } catch {
    return { state: 'damaged', record: empty() };
  }
}

function save(record) {
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(`${RECORD}.tmp`, JSON.stringify(record, null, 2) + '\n');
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
  for (const file of Object.keys(record.files)) if (!present.has(file)) delete record.files[file];
}

// Only absolute PATH entries: a gitleaks planted in the project must not count.
const onPath = (name) => (process.env.PATH || '').split(path.delimiter)
  .some((dir) => path.isAbsolute(dir) && [name, `${name}.exe`].some((file) => fs.existsSync(path.join(dir, file))));

function status(args) {
  const { state, record } = load();
  const inv = inventory();
  const inScope = under(scope(args));
  const groups = classify(inv.files.filter(inScope), record);
  const present = new Set(inv.files);
  print({
    root: ctx.root,
    ...(args.includes('--path') ? { matched: inv.files.filter(inScope).length } : {}),
    notScanned: inv.notScanned,
    record: state,
    checks: state === 'ok' && record.checks !== CHECKS_VERSION ? 'changed' : 'current',
    git: ctx.git,
    ignored: isIgnored(),
    gitleaks: onPath('gitleaks'),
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
  register(record, files);
  const g = classify(files, record);
  const pool = { recent: [...g.changed, ...g.new], older: g.uncovered, all: [...g.changed, ...g.new, ...g.uncovered] }[group]
    .filter(under(scope(args))).sort();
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
const findingFile = (text) => field(text, 'File').replace(/:\d+(-\d+)?$/, '');

function accept(args) {
  requireIgnored();
  if (!/^SEC-\d+$/.test(args[0] || '')) die(2, 'accept needs a finding id such as SEC-001');
  const target = path.join(FINDINGS, `${args[0]}.md`);
  if (!fs.existsSync(target)) die(2, `${args[0]} not found`);
  const file = findingFile(fs.readFileSync(target, 'utf8'));
  const stamp = isFile(file) ? `\n- Accepted at: ${hash(file)}` : '';
  const text = fs.readFileSync(target, 'utf8').replace(/^- Accepted at: .*\n/m, '');
  fs.writeFileSync(target, text.replace(/^- Status: .*$/m, `- Status: accepted${stamp}`));
  print({ accepted: args[0] });
}

function findings() {
  if (!fs.existsSync(FINDINGS)) return print([]);
  print(fs.readdirSync(FINDINGS).filter((n) => /^SEC-\d+\.md$/.test(n)).sort().map((name) => {
    const text = fs.readFileSync(path.join(FINDINGS, name), 'utf8');
    const [status, source, file] = [field(text, 'Status'), field(text, 'Source'), findingFile(text)];
    let action = 'none';
    if (status === 'open') action = source === 'code' && !isFile(file) ? 'close' : 'recheck';
    else if (status === 'accepted' && source === 'code' && isFile(file) && field(text, 'Accepted at') !== hash(file)) action = 'recheck';
    return { id: name.slice(0, -3), severity: field(text, 'Severity'), status, source, file, advisory: field(text, 'Advisory'), fingerprint: field(text, 'Fingerprint'), action };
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
  commands[command](args);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { CHECKS_VERSION };
