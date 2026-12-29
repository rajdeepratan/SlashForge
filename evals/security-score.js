'use strict';

// Scores the security scan against labelled cases. Not published.
//   node evals/security-score.js <cases.json> <findings folder | rules output.json>
// cases.json: [{ name, category, real }], where name is a source file's name without its extension.
// These rules were fixed before the first scored run.

const fs = require('node:fs');
const path = require('node:path');

// The weakness numbers that count as naming a category's hole.
const CWE = {
  cmdi: [77, 78, 88],
  crypto: [326, 327],
  hash: [327, 328, 916],
  ldapi: [90],
  pathtraver: [22, 23, 36, 73],
  securecookie: [319, 614],
  sqli: [89, 564],
  trustbound: [501],
  weakrand: [330, 331, 335, 337, 338],
  xpathi: [91, 643],
  xss: [79, 80, 83, 87],
};

const zero = () => ({ found: 0, missed: 0, falseAlarm: 0, quiet: 0 });
const nameOf = (file) => path.posix.basename(file.split('\\').join('/')).replace(/\.[^.]*$/, '');

function score(cases, findings) {
  const names = new Set(cases.map((c) => c.name));
  const total = zero();
  const categories = {};
  const onlyDisputed = { found: 0, falseAlarm: 0 };
  const other = [];
  for (const { name, category, real } of cases) {
    const mine = findings.filter((f) => nameOf(f.file) === name);
    const accepted = CWE[category].map((n) => `CWE-${n}`);
    const hits = mine.filter((f) => f.cwe.some((c) => accepted.includes(c)));
    const flagged = hits.length > 0;
    const outcome = real ? (flagged ? 'found' : 'missed') : (flagged ? 'falseAlarm' : 'quiet');
    categories[category] ||= zero();
    categories[category][outcome] += 1;
    total[outcome] += 1;
    if (flagged && hits.every((f) => f.disputed)) onlyDisputed[outcome] += 1;
    for (const f of mine.filter((m) => !hits.includes(m))) other.push({ name, category, real, cwe: f.cwe.join(', ') });
  }
  return { total, categories, onlyDisputed, other, outside: findings.filter((f) => !names.has(nameOf(f.file))).length };
}

function readFindings(dir) {
  return fs.readdirSync(dir).filter((f) => /^SEC-\d+\.md$/.test(f)).sort().map((f) => {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const field = (label) => text.match(new RegExp(`^- ${label}: (.*)$`, 'm'))?.[1].trim() || '';
    return {
      file: field('File').replace(/:\d+(-\d+)?$/, ''),
      cwe: field('CWE').match(/CWE-\d+/g) || [],
      disputed: /^## Disputed/m.test(text),
    };
  });
}

function readHits(json) {
  const out = JSON.parse(json);
  if (!out.ran) throw new Error(`The rule scan did not run: ${out.reason}`);
  return out.hits.map((h) => ({ file: h.file, cwe: h.cwe, disputed: false }));
}

module.exports = { score, readFindings, readHits, CWE };

if (require.main === module) {
  const [casesFile, source] = process.argv.slice(2);
  const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
  const findings = fs.statSync(source).isDirectory() ? readFindings(source) : readHits(fs.readFileSync(source, 'utf8'));
  console.log(JSON.stringify(score(cases, findings), null, 1));
}
