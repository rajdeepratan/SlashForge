'use strict';
// SlashForge scan tools: runs Semgrep and OSV-Scanner for slashforge-scan.cjs and keeps only safe
// fields. A report can quote source code, secrets included, so no message or source text leaves here.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const RULESETS = ['p/security-audit', 'p/owasp-top-ten', 'p/secrets'];
const CHUNK_FILES = 200;
// Windows limits a command line to 32767 characters.
const CHUNK_CHARS = 20000;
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

function repeatOf(all, start, length) {
  const at = (i) => all.slice(i, i + length).map((l) => l.trim()).join('\n');
  const text = at(start);
  let n = 0;
  for (let i = 0; i < start; i += 1) if (at(i) === text) n += 1;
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
  for (const item of raw) {
    const all = linesOf(item.file);
    const print = fingerprint(item.rule, item.file, all.slice(item.line - 1, item.end),
      repeatOf(all, item.line - 1, item.end - item.line + 1));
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
  const run = spawnSync(bin, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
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
    const version = spawnSync(bin, ['--version'], { cwd, encoding: 'utf8' }).stdout?.match(/\d+\.\d+\.\d+/)?.[0];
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
    const out = call(bin, ['scan', 'source', '--format', 'json', '--config', config, '-L', `:${file}`], cwd, [0, 1]);
    if (out.report) return { ran: true, vulns: readOsv(out.report) };
    return { ran: false, reason: out.status === 128 ? 'no packages found' : out.reason, vulns: [] };
  });
}

module.exports = { semgrep, osv, readSemgrep, readOsv, fingerprint, chunks };
