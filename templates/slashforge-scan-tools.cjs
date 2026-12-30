'use strict';
// SlashForge scan tools: runs Semgrep, OSV-Scanner and gitleaks for slashforge-scan.cjs and keeps only
// safe fields. A report can quote source code, secrets included, so no message or source text leaves here.
// It also makes the folder a dependency audit runs in, so no audit runs inside the project.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const RULESETS = ['p/security-audit', 'p/owasp-top-ten', 'p/secrets'];
const CHUNK_FILES = 200;
// Windows limits a command line to 32767 characters.
const CHUNK_CHARS = 20000;
const TIMEOUT = 20 * 60 * 1000;
// Semgrep's Python needs UTF-8 mode on Windows.
const env = () => ({ ...process.env, PYTHONUTF8: '1' });
const RANKS = ['no severity', 'Low', 'Medium', 'High', 'Critical'];
const WORDS = { ERROR: 'High', WARNING: 'Medium', INFO: 'Low', CRITICAL: 'Critical', HIGH: 'High', MODERATE: 'Medium', MEDIUM: 'Medium', LOW: 'Low' };
const word = (value) => (Object.hasOwn(WORDS, String(value)) ? WORDS[value] : null);
// Names come from reports about the project's files, so they are cut to what a name needs.
const safe = (value) => String(value ?? '').replace(/[^\w@./:+~-]/g, '_').slice(0, 200);

function chunks(files) {
  const out = [];
  let size = 0;
  for (const file of files) {
    const last = out[out.length - 1];
    if (!last || last.length >= CHUNK_FILES || size + file.length + 1 > CHUNK_CHARS) {
      out.push([file]);
      size = file.length + 1;
    } else {
      last.push(file);
      size += file.length + 1;
    }
  }
  return out;
}

// The same matched lines keep the same fingerprint when they move; a repeat of them gets its own.
function fingerprint(rule, file, lines, repeat) {
  const text = lines.map((l) => l.trim()).join('\n');
  return crypto.createHash('sha256').update([rule, file, text, repeat].join('\0')).digest('hex');
}

function repeatOf(lines, start, length) {
  let n = 0;
  for (let i = 0; i < start; i += 1) {
    let same = 0;
    while (same < length && lines[i + same] === lines[start + same]) same += 1;
    if (same === length) n += 1;
  }
  return n;
}

// One hit per hole: hits on overlapping lines of a file that share a CWE are merged.
function readSemgrep(report, linesOf) {
  const raw = (report.results || []).map((r) => ({
    rule: String(r.check_id).replace(/[^\w.-]/g, '_'),
    file: r.path,
    line: r.start.line,
    end: r.end.line,
    severity: word(r.extra?.severity) || 'Low',
    cwe: [r.extra?.metadata?.cwe].flat().map((c) => String(c).match(/CWE-\d+/)?.[0]).filter(Boolean),
  })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule));
  const hits = [];
  const trimmed = new Map();
  for (const item of raw) {
    const all = linesOf(item.file);
    if (!trimmed.has(item.file)) trimmed.set(item.file, all.map((l) => l.trim()));
    const print = fingerprint(item.rule, item.file, all.slice(item.line - 1, item.end),
      repeatOf(trimmed.get(item.file), item.line - 1, item.end - item.line + 1));
    const hit = hits.find((h) => h.file === item.file && item.line <= h.end && item.end >= h.line
      && h.cwe.some((c) => item.cwe.includes(c)));
    if (!hit) {
      const { rule, ...rest } = item;
      hits.push({ rules: [rule], ...rest, fingerprints: [print] });
      continue;
    }
    hit.end = Math.max(hit.end, item.end);
    hit.rules = [...new Set([...hit.rules, item.rule])].sort();
    hit.cwe = [...new Set([...hit.cwe, ...item.cwe])];
    if (!hit.fingerprints.includes(print)) hit.fingerprints.push(print);
    if (RANKS.indexOf(item.severity) > RANKS.indexOf(hit.severity)) hit.severity = item.severity;
  }
  return hits;
}

function inTmp(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slashforge-tool-'));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// The tool's stderr is never passed on: it can quote the file it failed on.
function call(bin, args, cwd, okay) {
  const run = spawnSync(bin, args, { cwd, env: env(), timeout: TIMEOUT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  if (run.error) return { reason: run.error.code || 'could not start' };
  if (!okay.includes(run.status)) return { status: run.status, reason: `exit ${run.status}` };
  try {
    return { report: JSON.parse(run.stdout) };
  } catch {
    return { reason: 'no readable report' };
  }
}

/**
 * Runs Semgrep on absolute file paths, from outside the project. `scanned` and `failed` are the paths
 * as given; a file with an error is failed, though Semgrep also lists it as scanned.
 */
function semgrep(bin, files) {
  return inTmp((cwd) => {
    const report = { results: [] };
    const scanned = new Set();
    const failed = new Set();
    const options = [...RULESETS.flatMap((r) => ['--config', r]), '--json', '--metrics=off', '--disable-nosem',
      '--disable-version-check', '--max-target-bytes=5000000'];
    for (const chunk of chunks(files)) {
      const out = call(bin, ['scan', ...options, ...chunk], cwd, [0]);
      if (!out.report) return { ran: false, reason: out.reason };
      // Normalised, so a report written with other slashes still matches the files asked for.
      report.results.push(...(out.report.results || []).map((r) => ({ ...r, path: path.normalize(r.path) })));
      for (const file of out.report.paths?.scanned || []) scanned.add(path.normalize(file));
      for (const error of out.report.errors || []) if (error.path) failed.add(path.normalize(error.path));
    }
    const version = spawnSync(bin, ['--version'], { cwd, env: env(), encoding: 'utf8' }).stdout?.match(/\d+\.\d+\.\d+/)?.[0];
    return { ran: true, version: version || 'unknown', report, scanned, failed };
  });
}

// One row per group of advisory ids, which are one vulnerability under several names.
function readOsv(report) {
  const rows = [];
  for (const source of report.results || []) {
    for (const item of source.packages || []) {
      for (const group of item.groups || []) {
        const ids = group.ids || [];
        const score = Number.parseFloat(group.max_severity);
        const stated = (item.vulnerabilities || []).filter((v) => ids.includes(v.id))
          .map((v) => word(v.database_specific?.severity)).find(Boolean);
        const scored = score >= 9 ? 'Critical' : score >= 7 ? 'High' : score >= 4 ? 'Medium' : score > 0 ? 'Low' : null;
        rows.push({
          package: safe(item.package?.name),
          version: safe(item.package?.version),
          id: safe(ids.find((id) => id.startsWith('GHSA-')) || ids[0]),
          severity: scored || stated || 'no severity',
        });
      }
    }
  }
  return rows;
}

// An empty --config file overrides the project's own osv-scanner.toml, which could hide advisories.
function osv(bin, file) {
  return inTmp((cwd) => {
    const config = path.join(cwd, 'empty.toml');
    fs.writeFileSync(config, '');
    // The ':' keeps a path with a colon in it from being read as a parser name.
    // Call analysis builds the project's code, so it is off.
    const out = call(bin, ['scan', 'source', '--format', 'json', '--config', config, '--no-call-analysis=go', '-L', `:${file}`], cwd, [0, 1]);
    if (out.report) return { ran: true, vulns: readOsv(out.report) };
    return { ran: false, reason: out.status === 128 ? 'no packages found' : out.reason, vulns: [] };
  });
}

const leakRow = (r) => {
  const row = {
    rule: safe(r.RuleID),
    file: String(r.File ?? '').replace(/[\x00-\x1f\x7f]/g, '_').slice(0, 500),
    line: Number(r.StartLine) || 0,
    commit: safe(r.Commit),
  };
  return { ...row, fingerprint: safe(r.Fingerprint || `${row.commit}:${row.file}:${row.rule}:${row.line}`) };
};

/**
 * Searches history with gitleaks. It is given the .git folder and its own settings, so the project's
 * .gitleaks.toml, .gitleaksignore and gitleaks:allow comments hide nothing.
 */
function gitleaks(bin, gitDir) {
  return inTmp((cwd) => {
    const config = path.join(cwd, 'gitleaks.toml');
    const report = path.join(cwd, 'report.json');
    fs.writeFileSync(config, '[extend]\nuseDefault = true\n');
    const options = ['--config', config, '--gitleaks-ignore-path', cwd, '--ignore-gitleaks-allow', '--no-banner', '--redact', '--report-format', 'json', '--report-path', report];
    let reason = 'no readable report';
    // Older versions have no git command.
    for (const args of [['git', ...options, gitDir], ['detect', '--source', gitDir, ...options]]) {
      fs.rmSync(report, { force: true });
      const run = spawnSync(bin, args, { cwd, env: env(), timeout: TIMEOUT, stdio: 'ignore' });
      if (run.status !== 0 && run.status !== 1) { reason = run.error?.code || `exit ${run.status}`; continue; }
      try {
        return { ran: true, leaks: JSON.parse(fs.readFileSync(report, 'utf8')).map(leakRow) };
      } catch { /* try the older command */ }
    }
    return { ran: false, reason, leaks: [] };
  });
}

const NATIVE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|Gemfile\.lock)$/;
const REQUIREMENTS = /(^|\/)(requirements[^/]*\.txt|requirements\/[^/]+\.txt)$/;
const NEEDS_MANIFEST = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml)$/;
const DEPENDENCY_KEYS = ['name', 'version', 'dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const PINNED = /^[A-Za-z0-9][\w.-]*(\[[\w.,-]*\])?\s*==\s*[\w.+!-]+(\s*;.*)?$/;
const AUDIT_PREFIX = 'slashforge-audit-';

// Every entry is name==version, so auditing it fetches and builds nothing.
function pinned(text) {
  return text.replace(/^\uFEFF/, '').replace(/\\\r?\n/g, ' ').split(/\r?\n/)
    .map((line) => line.replace(/(^|\s)#.*$/, '').replace(/\s--hash[= ]\S+/g, '').trim())
    .every((line) => !line || PINNED.test(line));
}

const regular = (file) => { try { return fs.lstatSync(file).isFile(); } catch { return false; } };

/**
 * A folder outside the project holding the lockfile and, with withManifest, a package.json cut down to
 * its dependency lists. The project's settings (.npmrc, .pnpmfile.cjs, ignore lists) stay behind: they
 * can run code or hide advisories. Returns { dir, name } or { reason }.
 */
function copy(root, file, { withManifest = false } = {}) {
  const from = path.join(root, file);
  if (!regular(from)) return { reason: 'not a regular file' };
  if (REQUIREMENTS.test(file) && !pinned(fs.readFileSync(from, 'utf8'))) return { reason: 'not fully pinned with ==' };
  let manifest;
  if (withManifest && NEEDS_MANIFEST.test(file)) {
    const source = path.join(path.dirname(from), 'package.json');
    if (!regular(source)) return { reason: 'the package.json beside it is missing or not a regular file' };
    try {
      const all = JSON.parse(fs.readFileSync(source, 'utf8'));
      manifest = Object.fromEntries(DEPENDENCY_KEYS.filter((k) => Object.hasOwn(all, k)).map((k) => [k, all[k]]));
    } catch {
      return { reason: 'the package.json beside it cannot be read' };
    }
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), AUDIT_PREFIX));
  const name = path.basename(from);
  fs.copyFileSync(from, path.join(dir, name));
  if (manifest) fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest, null, 2));
  return { dir, name };
}

// The folder for the ecosystem's own audit tool, or why there is none.
function auditFolder(root, file) {
  if (/(^|\/)go\.(mod|sum)$/.test(file)) return { reason: 'govulncheck reads the source, so it is not run here; OSV-Scanner checks go.mod' };
  if (!NATIVE.test(file) && !REQUIREMENTS.test(file)) return { reason: 'no audit tool here reads this file' };
  return copy(root, file, { withManifest: true });
}

module.exports = { semgrep, osv, gitleaks, copy, auditFolder, readSemgrep, readOsv, fingerprint, chunks };
