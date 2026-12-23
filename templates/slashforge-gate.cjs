#!/usr/bin/env node
'use strict';
// SlashForge gate: a PreToolUse (Claude Code, Codex) or beforeShellExecution (Cursor) hook that
// asks or blocks before push, PR creation, review posting, deploy and rollback.
// Usage: node slashforge-gate.cjs <claude|codex|cursor>   (the hook's JSON arrives on stdin)
// It reads command text, so it stops a skipped step, not a deliberate disguise.
const fs = require('node:fs');
const path = require('node:path');

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const WRAPPERS = new Set(['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'nice', 'xargs', 'stdbuf', 'setsid', 'find']);
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{']);
const base = (w) => w.slice(w.lastIndexOf('/') + 1);

// A heredoc opener at s[i], or null. The tag starts with a letter, so "1<<2" is not one.
function heredocAt(s, i) {
  if (s[i] !== '<' || s[i + 1] !== '<' || s[i + 2] === '<' || s[i - 1] === '<') return null;
  const m = /^<<-?[ \t]*(\\?)(['"]?)([A-Za-z_][\w.-]*)\2/.exec(s.slice(i, i + 200));
  return m && { length: m[0].length, tag: m[3], quoted: Boolean(m[1] || m[2]) };
}

// From the newline at s[i], the heredoc body and where it ends, or null when the tag never appears.
function heredocBody(s, i, tag) {
  const body = [];
  while (i < s.length) {
    const j = s.indexOf('\n', i + 1);
    const line = s.slice(i + 1, j < 0 ? s.length : j);
    const trimmed = line.replace(/^\t+/, '').replace(/\r$/, '');
    if (trimmed === tag) return { text: body.join('\n'), end: j < 0 ? s.length : j };
    // "EOF)" closes the heredoc and the substitution around it on one line.
    if (trimmed.startsWith(tag + ')')) return { text: body.join('\n'), end: i + 1 + line.indexOf(tag) + tag.length };
    body.push(line);
    i = j < 0 ? s.length : j;
  }
  return null;
}

// Index of the quote closing the one opened just before s[from]. An open quote blocks the command.
function quoteEnd(s, from, quote, escapes) {
  for (let i = from; i < s.length; i++) {
    if (escapes && s[i] === '\\') i++;
    else if (s[i] === quote) return i;
  }
  throw new Error('a quote is never closed');
}

// Index just past the ")" or backtick closing a substitution that starts at s[from].
function closing(s, from, end) {
  let depth = 0;
  let heredocs = [];
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') i++;
    else if (c === end && depth === 0) return i + 1;
    else if (c === '$' && s[i + 1] === "'") i = quoteEnd(s, i + 2, "'", true);
    else if (c === "'") i = quoteEnd(s, i + 1, "'", false);
    else if (c === '"') {
      for (i++; i < s.length && s[i] !== '"'; i++) {
        if (s[i] === '\\') i++;
        else if (s[i] === '$' && s[i + 1] === '(') i = closing(s, i + 2, ')') - 1;
      }
      if (i >= s.length) throw new Error('a quote is never closed');
    } else if (c === '#' && ' \t\n;('.includes(s[i - 1])) {
      while (i + 1 < s.length && s[i + 1] !== '\n' && !(end === '`' && s[i + 1] === end)) i++;
    } else if (heredocAt(s, i)) {
      const h = heredocAt(s, i);
      heredocs.push(h.tag);
      i += h.length - 1;
    } else if (c === '\n') {
      for (const tag of heredocs) {
        const body = heredocBody(s, i, tag);
        if (body) i = body.end;
      }
      heredocs = [];
      if (s[i] === end && depth === 0) return i + 1;
    } else if (c === '(') depth++;
    else if (c === ')') depth--;
  }
  throw new Error('a substitution is never closed');
}

// Splits a command line into simple commands (arrays of words), including the ones run inside
// $( ), backticks and heredocs fed to a shell. Redirection targets are dropped.
function segments(s, out = []) {
  let words = [];
  let word = null;
  let target = false;
  let heredocs = [];
  const add = (t) => { word = (word === null ? '' : word) + t; };
  const endWord = () => {
    if (word === null) return;
    if (!target) words.push(word);
    word = null;
    target = false;
  };
  const endSegment = () => { endWord(); target = false; if (words.length) out.push(words); words = []; };
  const substitution = (i) => {
    const tick = s[i] === '`';
    const start = i + (tick ? 1 : 2);
    const next = closing(s, start, tick ? '`' : ')');
    segments(s.slice(start, next - 1), out);
    add('$()');
    return next - 1;
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const h = c === '<' && heredocAt(s, i);
    if (c === '\\') { if (s[i + 1] !== '\n') add(s[i + 1] || ''); i++; }
    else if (c === '$' && s[i + 1] === "'") {
      const j = quoteEnd(s, i + 2, "'", true);
      add(s.slice(i + 2, j));
      i = j;
    } else if (c === "'") {
      const j = quoteEnd(s, i + 1, "'", false);
      add(s.slice(i + 1, j));
      i = j;
    } else if (c === '"') {
      add('');
      for (i++; i < s.length && s[i] !== '"'; i++) {
        if (s[i] === '\\' && '"\\$`\n'.includes(s[i + 1])) add(s[++i]);
        else if (s[i] === '`' || (s[i] === '$' && s[i + 1] === '(')) i = substitution(i);
        else add(s[i]);
      }
      if (i >= s.length) throw new Error('a quote is never closed');
    } else if (c === '`' || (c === '$' && s[i + 1] === '(')) i = substitution(i);
    else if (c === '#' && word === null) { while (i + 1 < s.length && s[i + 1] !== '\n') i++; }
    else if (h) {
      endWord();
      heredocs.push(h);
      i += h.length - 1;
    } else if (c === '\n') {
      const shell = words.concat(word || []).some((w) => SHELLS.has(base(w)));
      endSegment();
      for (const doc of heredocs) {
        const body = heredocBody(s, i, doc.tag);
        if (!body) continue;
        i = body.end;
        if (shell) segments(body.text, out);
        else if (!doc.quoted) for (const m of body.text.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) segments(m[1] || m[2], out);
      }
      heredocs = [];
    } else if (';&|()'.includes(c)) endSegment();
    else if (c === '<' || c === '>') {
      if (word !== null && /^\d+$/.test(word)) word = null;
      endWord();
      while ('<>&|'.includes(s[i + 1]) && i + 1 < s.length) i++;
      target = s[i + 1] !== '(';
    } else if (c === ' ' || c === '\t') endWord();
    else add(c);
  }
  endSegment();
  return out;
}

// Every simple command that would run: keywords and assignments stripped, wrappers, `sh -c`,
// `eval` and `submodule foreach` opened up.
function commands(line, depth = 0) {
  const out = [];
  const seen = new Set();
  const visit = (words) => {
    let i = 0;
    for (;;) {
      if (words[i] === 'function') i += 2;
      else if (i < words.length && (KEYWORDS.has(words[i]) || /^[A-Za-z_]\w*\+?=/.test(words[i]))) i++;
      else break;
    }
    const w = words.slice(i);
    // Suffixes of one command differ only in length, which keeps repeated wrappers linear.
    if (!w.length || seen.has(w.length)) return;
    seen.add(w.length);
    out.push(w);
    const name = base(w[0]);
    // A wrapper's own options vary, so every later word is tried as the command it runs.
    if (WRAPPERS.has(name)) for (let j = 1; j < w.length; j++) visit(w.slice(j));
    if (depth > 4) return;
    const run = (text) => out.push(...commands(text, depth + 1));
    if (name === 'eval') run(w.slice(1).join(' '));
    if (name === 'git' && w[1] === 'submodule' && w.includes('foreach')) run(w.slice(w.indexOf('foreach') + 1).join(' '));
    if (SHELLS.has(name)) {
      const flag = w.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
      const script = flag > 0 && w.slice(flag + 1).find((a) => !a.startsWith('-'));
      if (script) run(script);
    }
  };
  for (const words of segments(line.replace(/\r\n?/g, '\n'))) {
    seen.clear();
    visit(words);
  }
  return out;
}

function gitAction(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    i += /^(-C|-c|--git-dir|--work-tree|--namespace|--config-env)$/.test(args[i]) ? 2 : 1;
  }
  if (args[i] === 'push' || (args[i] === 'subtree' && args.includes('push'))) return 'git push';
  return null;
}

const API_VALUE = /^(-X|--method|-H|--header|-f|--raw-field|-F|--field|--input|-q|--jq|-t|--template|--hostname|--cache|-p|--preview)$/;

function ghApiAction(args) {
  let method = '';
  let endpoint = '';
  let fields = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-X' || a === '--method') method = args[i + 1] || '';
    else if (/^(-X|--method=)./.test(a)) method = a.replace(/^(-X|--method=)=?/, '');
    if (/^(-f|-F|--field|--raw-field|--input)/.test(a)) fields = true;
    if (API_VALUE.test(a)) i++;
    else if (!a.startsWith('-') && !endpoint) endpoint = a;
  }
  if (endpoint === 'graphql') {
    // A query held in a file, variable or substitution cannot be read, so it counts as a write.
    const writes = args.some((a) => /\bmutation\b/.test(a) || /^query=(@|\s*\$(\(\)|\{?\w+\}?)\s*$)/.test(a) || a.startsWith('--input'));
    return writes ? 'gh api graphql' : null;
  }
  const write = (method || (fields ? 'POST' : 'GET')).toUpperCase() !== 'GET';
  return write && /(^|\/)(pulls(\/|\?|$)|issues\/(\d+|comments)(\/|\?|$))/.test(endpoint) ? 'gh api (pull request write)' : null;
}

function ghAction(all) {
  const args = [];
  for (let i = 0; i < all.length; i++) {
    if (all[i] === '-R' || all[i] === '--repo' || all[i] === '--hostname') i++;
    else if (!/^(-R.|--repo=|--hostname=)/.test(all[i])) args.push(all[i]);
  }
  if (args[0] === 'api') return ghApiAction(args.slice(1));
  if (args[0] === 'pr' && ['create', 'new', 'review', 'comment'].includes(args[1])) {
    return `gh pr ${args[1] === 'new' ? 'create' : args[1]}`;
  }
  return null;
}

// Deploy and Rollback commands from every "## Release" section. A backticked command is taken from
// its cell; "none", "N/A", "manual" and "on merge" name no command.
function releaseCommands(markdown) {
  const out = [];
  let inRelease = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) inRelease = /^## Release( \(.+\))?\s*$/.test(line);
    const m = inRelease && /^\|\s*(Deploy|Rollback)\s*\|\s*(.*?)\s*\|\s*$/.exec(line);
    if (!m) continue;
    const quoted = [...m[2].matchAll(/`+([^`]+)`+/g)].map((q) => q[1]);
    for (const text of quoted.length ? quoted : [m[2]]) {
      const cmd = text.replace(/\\\|/g, '|').trim();
      if (cmd && !/^(none|n\/a|manual|on merge)(?![\w./-])/i.test(cmd)) out.push(cmd);
    }
  }
  return out;
}

// Parts of a compound deploy command that only prepare or report, and so stay free.
const PREPARATION = [
  /^(cd|echo|export|source|\.|true|set|test|\[|tee|cat|grep|head|tail|sleep|date|mkdir|rm|cp|pytest|tsc|eslint)( |$)/,
  /^(npm|pnpm|yarn|bun)( run)? (ci|install|build|test|lint)(:\S+)?( |$)/,
  /^(pip3?|poetry|bundle|composer) install( |$)/,
  /^(go (build|test|vet|mod)|cargo (build|test|check)|docker build|(vite|next|astro) build)( |$)/,
  /^((make|mvn|gradle|\.\/gradlew) (build|test|clean)|git (pull|fetch|checkout|switch|status))( |$)/,
];

const PLACEHOLDER = /\$\{?\w*\}?|<[^>]*>/;
const isPlaceholder = (w) => PLACEHOLDER.test(w);
const isBlank = (w) => w.replace(new RegExp(PLACEHOLDER, 'g'), '') === '';

// A recorded word with a placeholder still has to match the text around it: "deploy-$ENV".
function sameWord(word, recorded) {
  if (!isPlaceholder(recorded)) return word === recorded;
  const literal = recorded.split(new RegExp(PLACEHOLDER, 'g'));
  return new RegExp(`^${literal.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(word);
}

// `bash -x ./ops/x.sh`, `source ops/x.sh`, `ops/x.sh` and `./ops/x.sh` are the same run.
function runForm(words) {
  let w = words;
  if (SHELLS.has(base(w[0])) || w[0] === 'source' || w[0] === '.') {
    const at = w.findIndex((a, i) => i > 0 && !a.startsWith('-'));
    if (at > 0) w = w.slice(at);
  }
  return [w[0].replace(/^\.\//, ''), ...w.slice(1)];
}

// The program and its subcommands must lead, in order. Flags narrow the match only when there is no
// subcommand, as in "vercel --prod".
function runsRecorded(words, recorded) {
  const w = runForm(words);
  const r = runForm(recorded);
  if (r[0].includes('/') && !w[0].includes('/')) r[0] = base(r[0]);
  let n = 1;
  while (n < r.length && !r[n].startsWith('-') && !isBlank(r[n])) n++;
  if (!r.slice(0, n).every((part, i) => w[i] !== undefined && sameWord(w[i], part))) return false;
  if (n > 1) return true;
  // A flag whose value is a placeholder is optional: the deploy runs without it too.
  return r.slice(n).every((part, i, rest) => isPlaceholder(part)
    || (part.startsWith('-') && rest[i + 1] !== undefined && isPlaceholder(rest[i + 1]))
    || w.slice(n).includes(part));
}

// A release cell may hold prose ("Vercel's dashboard"): it must never block unrelated commands.
function parseRecorded(command) {
  // "<app>" would otherwise be read as a redirection.
  const text = command.replace(/<[\w .:-]+>/g, '$PLACEHOLDER');
  try {
    return commands(text);
  } catch {
    return [text.split(/\s+/)];
  }
}

function recordedCommands(release) {
  return release.flatMap((command) => {
    const parts = parseRecorded(command);
    const acting = parts.filter((w) => !PREPARATION.some((re) => re.test(w.join(' '))));
    return acting.length ? acting : parts;
  });
}

// The guarded action a command line would perform, or null.
function guarded(line, release = []) {
  const recorded = recordedCommands(release);
  for (const words of commands(line)) {
    const name = base(words[0]);
    const action = name === 'git' ? gitAction(words.slice(1)) : name === 'gh' ? ghAction(words.slice(1)) : null;
    if (action) return action;
    const hit = recorded.find((r) => runsRecorded(words, r));
    if (hit) return hit.join(' ');
  }
  return null;
}

// The script lives at <repo>/.<host>/hooks/, so the release file is found from there, not from cwd.
function readRelease() {
  try {
    return releaseCommands(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'slashforge', 'architecture.md'), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

function fromPowerShell(command) {
  return command.replace(/@'[\s\S]*?\n'@|@"[\s\S]*?\n"@/g, "''").replace(/`\r?\n/g, ' ').replace(/`/g, '').replace(/\\/g, '/');
}

// What the hook prints. Never "allow" on Claude Code or Codex: it could skip their own prompts.
function respond(host, input, release) {
  if (!['claude', 'codex', 'cursor'].includes(host)) throw new Error(`unknown host "${host}"`);
  let command = host === 'cursor' ? input.command : input.tool_input && input.tool_input.command;
  if (Array.isArray(command)) command = command.join(' ');
  if (typeof command !== 'string') {
    if (input.tool_name === 'Monitor' && input.tool_input) return null;
    throw new Error('no command in the hook input');
  }
  if (input.tool_name === 'PowerShell') command = fromPowerShell(command);
  const action = guarded(command, release);
  if (!action) return host === 'cursor' ? { permission: 'allow' } : null;
  if (host === 'claude') {
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask',
      permissionDecisionReason: `SlashForge gate: this runs "${action}". Approve it?` } };
  }
  const reason = `SlashForge gate blocked "${action}". Do not retry or rephrase it. Ask the user to run it `
    + 'in their own terminal if they approve, then continue.';
  if (host === 'cursor') return { permission: 'deny', user_message: reason, agent_message: reason };
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
}

if (require.main === module) {
  try {
    const out = respond(process.argv[2], JSON.parse(fs.readFileSync(0, 'utf8')), readRelease());
    if (out) process.stdout.write(JSON.stringify(out));
  } catch (err) {
    process.stderr.write(`SlashForge gate could not check this command, so it is blocked: ${err.message}\n`);
    process.exitCode = 2;
  }
}

module.exports = { guarded, releaseCommands, respond };
