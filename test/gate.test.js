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

const commit = (body, then) => `git commit -m "$(cat <<'EOF'\n${body}\nEOF\n)"${then}`;

test('quotes and brackets in a commit message do not hide what follows', () => {
  const r = repo();
  for (const body of ["fix: the user's input", 'a " mark', 'an ( open', 'a ) close', "don't and can't"]) {
    for (const then of [' && git push', '\ngit push', ' && gh pr create --fill']) {
      assert.strictEqual(decision(r, 'claude', commit(body, then)), 'ask', body + then);
    }
    assert.strictEqual(decision(r, 'claude', commit(body, '')), null, body);
  }
});

test('less common but plausible forms are caught', () => {
  const r = repo();
  for (const c of ["git commit -m $'fix: don\\'t' && git push", 'git add . \r\ngit push\r\n', '>log git push',
    '2>&1 git push', '(( x = 1<<2 ))\ngit push', 'function f { git push; }; f', 'bash -c -x "git push"',
    'find . -maxdepth 0 -exec git push ;', 'setsid git push', 'git submodule foreach git push',
    "gh api graphql -f query=\"$(cat <<'EOF'\nmutation { x }\nEOF\n)\"", 'gh api graphql -f query="$Q"',
    'gh api repos/o/r/issues/comments/5 -X DELETE', 'sudo '.repeat(30) + 'git push']) {
    assert.strictEqual(decision(r, 'claude', c), 'ask', c);
  }
  for (const c of ['gh api repos/o/r/issues -f title=bug', 'gh api repos/o/r/labels -f name=x',
    "gh api graphql -f query='query($o:String!) { x }'"]) assert.strictEqual(decision(r, 'claude', c), null, c);
});

test('a command that never closes a quote is blocked, not waved through', () => {
  assert.strictEqual(run(repo(), 'claude', 'echo "abc && git push').status, 2);
});

const rec = (cmd) => repo(`## Release\n| Step | Command |\n|---|---|\n| Deploy | ${cmd} |\n| Rollback | N/A |\n`);
function matches(cell, yes, no) {
  const r = rec(cell);
  for (const c of yes) assert.strictEqual(decision(r, 'claude', c), 'ask', `${cell} should guard: ${c}`);
  for (const c of no) assert.strictEqual(decision(r, 'claude', c), null, `${cell} should not guard: ${c}`);
}

test('preparation steps of a recorded deploy stay free', () => {
  matches('`npm run build && npm run deploy`', ['npm run deploy'], ['npm run build']);
  matches('`npm ci && make ship`', ['make ship'], ['npm ci']);
  matches('`test -f dist && make deploy \\| tee log`', ['make deploy'], ['test -f dist', 'tee log']);
  matches('`npm run build`', ['npm run build'], []);
});

test('the usual ways of running a recorded command are recognised', () => {
  matches('`./ops/deploy.sh`', ['bash ops/deploy.sh', 'sh ./ops/deploy.sh', 'ops/deploy.sh', 'cd ops && ./deploy.sh'],
    ['cat ops/deploy.sh']);
  matches('`fly deploy --app <app>`', ['fly deploy --app foo', 'fly deploy'], ['fly status']);
  matches('`VERSION=$TAG ./rollback.sh $PREV`', ['./rollback.sh v1', './rollback.sh'], []);
  matches('`npm run deploy` (prod)', ['npm run deploy'], []);
  matches('`vercel --prod`', ['vercel --yes --prod'], ['vercel', 'vercel logs']);
  matches('on merge (GitHub Actions)', [], ['on merge']);
});

test('a release step written in prose never blocks other commands', () => {
  for (const cell of ["Promote in Vercel's dashboard", 'press the "Promote" button, 6" wide']) {
    matches(cell, [], ['ls', 'git status']);
  }
});

test('common build, test and install steps of a recorded deploy stay free', () => {
  matches('`pip install -r r.txt && pytest && ./deploy.sh`', ['./deploy.sh'], ['pytest', 'pip install -r r.txt']);
  matches('`go test ./... && goreleaser release`', ['goreleaser release'], ['go test ./...']);
  matches('`cargo build --release && fly deploy`', ['fly deploy'], ['cargo build --release']);
  matches('`docker build -t app . && docker push app`', ['docker push app'], ['docker build -t app .']);
  matches('`rm -rf dist && vite build && wrangler pages deploy dist`', ['wrangler pages deploy dist'],
    ['rm -rf dist', 'vite build']);
  matches('`npm run build:prod && firebase deploy`', ['firebase deploy'], ['npm run build:prod']);
});

test('a placeholder keeps the text around it, and flags after a subcommand are optional', () => {
  matches('`make deploy-$ENV`', ['make deploy-prod'], ['make test', 'make lint']);
  matches('`npm run deploy:$ENV`', ['npm run deploy:prod'], ['npm run dev']);
  matches('`./deploy-<env>.sh`', ['./deploy-prod.sh', 'bash deploy-prod.sh'], ['./build.sh']);
  matches('`fly deploy --remote-only`', ['fly deploy'], ['fly logs']);
  matches('`./ops/deploy.sh`', ['bash -x ops/deploy.sh', 'source ops/deploy.sh', '. ./ops/deploy.sh'], []);
  matches('`make api` then `make web`', ['make api', 'make web'], ['make test']);
  matches('manual-deploy.sh', ['./manual-deploy.sh'], []);
});

test('PowerShell quoting and shell comments do not cause false blocks', () => {
  const r = repo();
  const ps = (command) => run(r, 'claude', '', JSON.stringify({ tool_name: 'PowerShell', tool_input: { command } }));
  for (const c of ['cd "C:\\Users\\me\\"', 'Write-Output "a`nb"', 'dir `\n -Force', "$x = @'\ndon't\n'@"]) {
    assert.deepStrictEqual([ps(c).status, ps(c).stdout], [0, ''], c);
  }
  assert.match(ps('cd "C:\\x\\"; git push').stdout, /ask/);
  assert.strictEqual(decision(r, 'claude', "x=$(\n # 1) the user's step\n ls\n)"), null);
  assert.strictEqual(decision(r, 'claude', "cat <<'EOF'\n  EOF\ndon't\nEOF\ngit push"), 'ask');
});
