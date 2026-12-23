'use strict';
// R4: the opt-in hook that asks or blocks before push, PR, review posting, deploy and rollback.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SRC = path.join(__dirname, '..', 'templates', 'slashforge-gate.cjs');

// The script runs from a copy inside the repo it guards, in an ESM package, as setup installs it.
function repo(release) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sf gate '));
  fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}');
  fs.mkdirSync(path.join(root, '.claude', 'hooks'), { recursive: true });
  const script = path.join(root, '.claude', 'hooks', 'slashforge-gate.cjs');
  fs.copyFileSync(SRC, script);
  if (release) {
    fs.mkdirSync(path.join(root, 'docs', 'slashforge'), { recursive: true });
    fs.writeFileSync(path.join(root, 'docs', 'slashforge', 'architecture.md'), release);
  }
  return { root, script };
}
function run(r, host, command, raw) {
  const input = raw !== undefined ? raw
    : JSON.stringify(host === 'cursor' ? { command } : { tool_name: 'Bash', tool_input: { command } });
  return spawnSync(process.execPath, [r.script, host], { input, encoding: 'utf8' });
}
function decision(r, host, command) {
  const p = run(r, host, command);
  assert.strictEqual(p.status, 0, `${command}: ${p.stderr}`);
  if (!p.stdout) return null;
  const o = JSON.parse(p.stdout);
  return host === 'cursor' ? o.permission : o.hookSpecificOutput.permissionDecision;
}

const GUARDED = [
  'git push', 'git push -u origin feat/x', 'cd app && git push', 'git status; git push',
  'git -C ../x push', 'git -c a=b push', 'git --no-pager push', 'FOO=1 git push', '/usr/bin/git push',
  'true\ngit push', 'echo hi | git push', 'echo "$(git push)"', 'echo `git push`', '(git push)',
  'bash -c "git push"', "sh -lc 'cd x && git push'", 'eval "git push"', 'sudo -u bob git push',
  'env A=1 git push', 'timeout 30 git push', 'xargs git push', 'if true; then git push; fi',
  "bash <<'EOF'\ngit push\nEOF", 'git subtree push --prefix=a origin main', 'git push # done',
  'git commit -m x && \\\n git push', 'cat <<EOF\n$(git push)\nEOF',
  'gh pr create --fill', 'gh pr -R o/r create', 'gh -R o/r pr create', 'gh pr new',
  'gh pr review 3 --approve', 'gh pr comment 3 -b hi',
  'gh api repos/o/r/pulls/3/reviews --input p.json', 'gh api repos/o/r/issues/3/comments -f body=x',
  'gh api -X DELETE repos/o/r/pulls/comments/9', 'gh api --method=PATCH repos/o/r/pulls/3',
  "gh api graphql -f query='mutation { addComment(input:{}) { x } }'",
  'gh api graphql -F query=@q.graphql',
];
const FREE = [
  'git status', 'git stash push', 'git commit -m "fix git push"', 'echo "git push"', "echo 'git push'",
  'grep -r "gh pr create" .', 'git log --grep=push', 'git config push.default simple', 'ls # git push',
  'cat <<EOF > a.md\ngit push\nEOF', 'gh pr view 3', 'gh pr list', 'gh pr diff 3', 'gh pr checks 3',
  'gh api repos/o/r/pulls/3/comments', 'gh api -X GET repos/o/r/pulls -f state=open',
  "gh api graphql -f query='query { viewer { login } }'", 'npm test', '',
];

test('each host asks or denies for every guarded command', () => {
  const r = repo();
  for (const [host, want] of [['claude', 'ask'], ['codex', 'deny'], ['cursor', 'deny']]) {
    for (const c of GUARDED) assert.strictEqual(decision(r, host, c), want, `${host}: ${c}`);
  }
});

test('other commands are left alone', () => {
  const r = repo();
  for (const c of FREE) {
    assert.strictEqual(decision(r, 'claude', c), null, c);
    assert.strictEqual(decision(r, 'codex', c), null, c);
    // Cursor treats silence from a fail-closed hook as a failure, so it gets an explicit allow.
    assert.strictEqual(decision(r, 'cursor', c), 'allow', c);
  }
});

const RELEASE = `# Arch

## Release
| Step | Command |
|---|---|
| Deploy | \`npm run build && npm run deploy\` |
| Health check | \`curl -f https://x/health\` |
| Rollback | none |

## Release (staging)
| Step | Command |
|---|---|
| Deploy | on merge |
| Rollback | \`./ops/rollback.sh staging\` |

## Design decisions
| Deploy | \`npm test\` |
`;

test('deploy and rollback commands come from the release sections', () => {
  const r = repo(RELEASE);
  for (const c of ['npm run deploy', 'npm run build && npm run deploy', 'cd x && npm run deploy -- --force',
    './ops/rollback.sh staging']) assert.strictEqual(decision(r, 'claude', c), 'ask', c);
  for (const c of ['npm run deploy:preview', 'curl -f https://x/health', 'npm test', 'none', './ops/rollback.sh prod']) {
    assert.strictEqual(decision(r, 'claude', c), null, c);
  }
});

test('unreadable input, an unknown host or a broken release file blocks', () => {
  const r = repo();
  for (const [host, raw] of [['claude', 'not json'], ['claude', '{}'], ['cursor', ''], ['nope', '{"command":"ls"}']]) {
    const p = run(r, host, '', raw);
    assert.strictEqual(p.status, 2, `${host} ${raw}`);
    assert.match(p.stderr, /SlashForge/);
  }
  fs.mkdirSync(path.join(r.root, 'docs', 'slashforge', 'architecture.md'), { recursive: true });
  assert.strictEqual(run(r, 'claude', 'ls').status, 2);
});

test('a Monitor watching a socket has no command and is left alone', () => {
  const p = run(repo(), 'claude', '', JSON.stringify({ tool_name: 'Monitor', tool_input: { ws: {} } }));
  assert.deepStrictEqual([p.status, p.stdout], [0, '']);
});

test('the wired command blocks when the script is missing', () => {
  const p = spawnSync('sh', ['-c', 'node "/no such dir/slashforge-gate.cjs" claude || exit 2'], { input: '{}' });
  assert.strictEqual(p.status, 2);
});

const { GUIDE_FILES, ASSET_FILES, renderTemplate } = require('../bin/install.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'templates', f), 'utf8');

test('setup offers the gate on every host, and each host wires a command that fails closed', () => {
  assert.ok(GUIDE_FILES.includes('slashforge-gate.md') && ASSET_FILES.includes('slashforge-gate.cjs'));
  for (const host of ['claude', 'cursor', 'codex']) {
    const render = (f) => renderTemplate(read(f), { installPath: '/kit', version: '0', pkgName: 'slashforge', targetName: host });
    assert.match(render(path.join('slashforge', 'setup.md')), /\/kit\/slashforge-gate\.md/, host);
    const guide = render('slashforge-gate.md');
    assert.match(guide, new RegExp(`slashforge-gate\\.cjs\\\\?"? ${host} \\|\\| exit 2`), host);
    assert.ok(guide.split('\n').length <= 200);
    for (const block of guide.match(/```json\n[\s\S]*?\n```/g)) JSON.parse(block.slice(8, -4));
  }
});
