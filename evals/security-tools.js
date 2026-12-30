#!/usr/bin/env node
// Runs the security scan's scanner commands with the real Semgrep, OSV-Scanner and gitleaks on a made-up
// project, and fails if a planted problem is missing. For maintainers and CI; not published to npm.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'templates', 'slashforge-scan.cjs');
const APP = `const express = require('express');
const { exec } = require('child_process');
const app = express();
app.get('/ping', (req, res) => {
  exec('ping -c 1 ' + req.query.host, (e, out) => res.send(out));
});
app.get('/run', (req, res) => { res.send(eval(req.query.code)); }); // nosemgrep
`;

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sf-real-')));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir });
const scan = (...args) => JSON.parse(execFileSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' }));

try {
  git('init', '-q');
  // A made-up key, committed and then removed, so only the history holds it.
  const key = `AKIA${Array.from(crypto.randomBytes(16), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[b % 32]).join('')}`;
  write('.gitignore', '.slashforge/\n');
  write('config.js', `module.exports = { awsKey: '${key}' };\n`);
  git('add', '-A');
  git('commit', '-qm', 'one');
  write('config.js', 'module.exports = {};\n');
  write('src/app.js', APP);
  write('test/app.test.js', APP);
  write('composer.lock', '{"packages":[{"name":"guzzlehttp/guzzle","version":"7.4.0"}],"packages-dev":[]}\n');
  write('.semgrepignore', 'src/app.js\n');
  // Neither of these may hide the key from the scan.
  write('.gitleaks.toml', '[extend]\nuseDefault = true\n[allowlist]\npaths = ["config.js"]\n');
  write('.gitleaksignore', `${git('rev-parse', 'HEAD').toString().trim()}:config.js:aws-access-token:1\n`);
  git('add', '-A');
  git('commit', '-qm', 'two');

  const status = scan('status');
  assert.deepStrictEqual([status.semgrep, status.osvScanner, status.gitleaks], [true, true, true], 'all three tools found');

  const rules = scan('rules');
  assert.ok(rules.ran, `rule scan did not run: ${rules.reason}`);
  const found = rules.hits.map((h) => `${h.file}:${h.line} ${h.cwe.join('+')}`);
  console.log(`Semgrep ${rules.version}, ${rules.scanned} files, not checked ${rules.notChecked.join(', ') || 'none'}`);
  console.log(found.join('\n'));
  for (const file of ['src/app.js', 'test/app.test.js']) {
    assert.ok(found.includes(`${file}:5 CWE-78`), `${file}: command injection, despite .semgrepignore`);
    assert.ok(found.includes(`${file}:7 CWE-95`), `${file}: eval, despite its nosemgrep comment`);
  }

  const lock = status.dependencyFiles.indexOf('composer.lock') + 1;
  const [deps] = scan('deps', String(lock));
  assert.ok(deps.ran, `OSV-Scanner did not run: ${deps.reason}`);
  console.log(`OSV-Scanner: ${deps.vulns.length} advisories`);
  assert.ok(deps.vulns.some((v) => v.package === 'guzzlehttp/guzzle' && v.severity === 'High'), 'the planted package');

  const history = scan('history');
  assert.ok(history.ran, `gitleaks did not run: ${history.reason}`);
  console.log(`gitleaks: ${history.leaks.map((l) => `${l.rule} ${l.file}:${l.line}`).join(', ')}`);
  assert.ok(history.leaks.some((l) => l.file === 'config.js'), 'the removed key, despite the project ignoring it');
  assert.ok(!JSON.stringify(history).includes(key) && !JSON.stringify(rules).includes(key), 'the key is never printed');
  console.log('All planted problems found.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
