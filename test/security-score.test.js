'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { score, readFindings, readHits } = require('../evals/security-score.js');

const item = (name, category, real) => ({ name, category, real });
const found = (name, cwe, extra) => ({ file: `src/web/${name}.java`, cwe: [cwe], disputed: false, ...extra });

test('a case is found, missed, a false alarm or correctly quiet', () => {
  const map = [item('A', 'sqli', true), item('B', 'sqli', true), item('C', 'sqli', false), item('D', 'sqli', false)];
  const got = score(map, [found('A', 'CWE-89'), found('C', 'CWE-89')]);
  assert.deepEqual(got.total, { found: 1, missed: 1, falseAlarm: 1, quiet: 1 });
  assert.deepEqual(got.categories.sqli, got.total);
});

test('a related weakness number counts, an unrelated one is listed and not scored', () => {
  const map = [item('A', 'weakrand', true), item('B', 'sqli', true), item('C', 'sqli', false)];
  const got = score(map, [found('A', 'CWE-338'), found('B', 'CWE-79'), found('C', 'CWE-79')]);
  assert.deepEqual(got.total, { found: 1, missed: 1, falseAlarm: 0, quiet: 1 });
  assert.deepEqual(got.other, [{ name: 'B', category: 'sqli', real: true, cwe: 'CWE-79' }, { name: 'C', category: 'sqli', real: false, cwe: 'CWE-79' }]);
});

test('a finding outside the cases is counted apart', () => {
  const got = score([item('A', 'xss', true)], [{ file: 'src/util/Utils.java', cwe: ['CWE-79'], disputed: false }]);
  assert.deepEqual([got.total.missed, got.outside], [1, 1]);
});

test('a disputed finding counts, and is shown apart', () => {
  const map = [item('A', 'xss', true), item('B', 'xss', false), item('C', 'xss', false)];
  const got = score(map, [found('A', 'CWE-79', { disputed: true }), found('B', 'CWE-79', { disputed: true }), found('C', 'CWE-79'), found('C', 'CWE-79', { disputed: true })]);
  assert.deepEqual(got.total, { found: 1, missed: 0, falseAlarm: 2, quiet: 0 });
  assert.deepEqual(got.onlyDisputed, { found: 1, falseAlarm: 1 });
});

test('saved findings are read from their files', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-score-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'SEC-001.md'), '# SEC-001: x\n\n- Status: open\n- CWE: CWE-89\n- Found by: AI review\n- File: src/web/A.java:12-14\n');
  fs.writeFileSync(path.join(dir, 'SEC-002.md'), '# SEC-002: y\n\n- CWE: CWE-79, CWE-80\n- File: src/web/B.java\n\n## Disputed\n\nSafe.\n');
  assert.deepEqual(readFindings(dir), [
    { file: 'src/web/A.java', cwe: ['CWE-89'], disputed: false },
    { file: 'src/web/B.java', cwe: ['CWE-79', 'CWE-80'], disputed: true },
  ]);
});

test('rule hits are read from the output of the rules command', () => {
  const out = JSON.stringify({ ran: true, hits: [{ file: 'src/web/A.java', cwe: ['CWE-327'] }] });
  assert.deepEqual(readHits(out), [{ file: 'src/web/A.java', cwe: ['CWE-327'], disputed: false }]);
  assert.throws(() => readHits(JSON.stringify({ ran: false, reason: 'exit 7' })), /did not run/);
});
