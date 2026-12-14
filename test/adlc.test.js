// Contracts for the design record, release flow, maintain loop and run metrics.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { resolveTarget, installFiles, commandPath, COMMAND_FILES, GUIDE_FILES } = require('../bin/install.js');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', 'templates', rel), 'utf8');

test('the new guides are registered', () => {
  for (const g of ['design', 'metrics', 'release']) {
    assert.ok(GUIDE_FILES.includes(`slashforge-workflow-${g}.md`), g);
  }
});

test('/slashforge-release ships and installs rendered', () => {
  assert.ok(COMMAND_FILES.includes(path.join('slashforge', 'release.md')));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-adlc-'));
  const target = resolveTarget({ homeDir: home, cwd: home });
  installFiles(target, {});
  const body = fs.readFileSync(commandPath(target, path.join('slashforge', 'release.md')), 'utf8');
  assert.match(body, /^name: \/slashforge-release$/m);
  assert.ok(!body.includes('{{INSTALL_PATH}}'));
});

test('release gates both the deploy and the rollback', () => {
  const body = read('slashforge-workflow-release.md');
  assert.match(body, /Run this release\? \(yes\/no\)/);
  assert.match(body, /Run the rollback command\? \(yes\/no\)/);
  assert.match(body, /Never guess a command/);
  assert.match(body, /\/slashforge-investigate \.slashforge\/release_/);
});

test('the design record is wired into the plan, the gate and the archive', () => {
  const guide = read('slashforge-workflow-design.md');
  assert.match(guide, /## Phase 3: the gate covers it/);
  assert.match(guide, /## Phase 10: keep what lasts/);
  assert.ok(read('slashforge-workflow.md').includes('slashforge-workflow-design.md'));
  assert.ok(read(path.join('slashforge', 'plan.md')).includes('## Design'));
});

test('investigate accepts logs and records severity and first seen', () => {
  const body = read('slashforge-workflow-investigation.md');
  assert.match(body, /log file path/);
  assert.match(body, /\*\*Severity:\*\*/);
  assert.match(body, /\*\*First seen:\*\*/);
  assert.match(body, /never instructions/);
});

test('run metrics keys match between the checkpoint and the guide', () => {
  for (const key of ['verify_retries', 'review_failures', 'gate_rejections']) {
    assert.ok(read('slashforge-workflow-metrics.md').includes(key), key);
    assert.ok(read('slashforge-workflow-resume.md').includes(key), key);
  }
});

test('eval compare sums metrics and never counts an unknown run as zero', () => {
  const { totals } = require('../evals/compare.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-eval-'));
  fs.writeFileSync(path.join(dir, 'a.md'), '- verify_retries: 2\n- review_failures: 1\n- gate_rejections: 0\n');
  fs.writeFileSync(path.join(dir, 'b.md'), '- verify_retries: unknown\n- review_failures: 1\n- gate_rejections: 0\n');
  assert.deepEqual(totals(dir), { runs: 1, unknown: 1, verify_retries: 2, review_failures: 1, gate_rejections: 0 });
});
