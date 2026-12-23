#!/usr/bin/env node
'use strict';
// SlashForge gate: a PreToolUse (Claude Code, Codex) or beforeShellExecution (Cursor) hook that
// asks or blocks before push, PR creation, review posting, deploy and rollback.
// Usage: node slashforge-gate.cjs <claude|codex|cursor>   (the hook's JSON arrives on stdin)
// It reads command text, so it stops a skipped step, not a deliberate disguise.
const fs = require('node:fs');
const path = require('node:path');

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const WRAPPERS = new Set(['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'nice', 'xargs', 'stdbuf']);
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{']);
const base = (w) => w.slice(w.lastIndexOf('/') + 1);

// Index just past the ")" or "`" closing a substitution that starts at `from`.
function closing(s, from, end) {
  let depth = 0;
  let quote = '';
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && quote !== "'") i++;
    else if (quote) { if (c === quote) quote = ''; }
    else if (c === end && depth === 0) return i + 1;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
  }
  return s.length + 1;
}

// Splits a command line into simple commands (arrays of words), including the ones run inside
// $( ), backticks and heredocs fed to a shell.
function segments(s, out = []) {
  let words = [];
  let word = null;
  let heredocs = [];
  const add = (t) => { word = (word === null ? '' : word) + t; };
  const endWord = () => { if (word !== null) words.push(word); word = null; };
  const endSegment = () => { endWord(); if (words.length) out.push(words); words = []; };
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
    if (c === '\\') { if (s[i + 1] !== '\n') add(s[i + 1] || ''); i++; }
    else if (c === "'") {
      const j = s.indexOf("'", i + 1);
      add(s.slice(i + 1, j < 0 ? s.length : j));
      i = j < 0 ? s.length : j;
    } else if (c === '"') {
      add('');
      for (i++; i < s.length && s[i] !== '"'; i++) {
        if (s[i] === '\\' && '"\\$`\n'.includes(s[i + 1])) add(s[++i]);
        else if (s[i] === '`' || (s[i] === '$' && s[i + 1] === '(')) i = substitution(i);
        else add(s[i]);
      }
    } else if (c === '`' || (c === '$' && s[i + 1] === '(')) i = substitution(i);
    else if (c === '#' && word === null) { while (i + 1 < s.length && s[i + 1] !== '\n') i++; }
    else if (c === '<' && s[i + 1] === '<' && s[i + 2] !== '<') {
      const m = /^<<-?[ \t]*(\\?)(['"]?)([\w.-]+)\2/.exec(s.slice(i));
      if (!m) { endWord(); i++; continue; }
      endWord();
      heredocs.push({ tag: m[3], quoted: Boolean(m[1] || m[2]) });
      i += m[0].length - 1;
    } else if (c === '\n') {
      const shell = words.concat(word || []).some((w) => SHELLS.has(base(w)));
      endSegment();
      for (const h of heredocs) {
        const body = [];
        while (i + 1 < s.length) {
          const j = s.indexOf('\n', i + 1);
          const line = s.slice(i + 1, j < 0 ? s.length : j);
          i = j < 0 ? s.length : j;
          if (line.trim() === h.tag) break;
          body.push(line);
        }
        const text = body.join('\n');
        if (shell) segments(text, out);
        else if (!h.quoted) for (const m of text.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) segments(m[1] || m[2], out);
      }
      heredocs = [];
    } else if (';&|()'.includes(c)) endSegment();
    else if (' \t<>'.includes(c)) endWord();
    else add(c);
  }
  endSegment();
  return out;
}

// Every simple command that would run: keywords and assignments stripped, wrappers and
// `sh -c` / `eval` opened up.
function commands(line, depth = 0) {
  const out = [];
  const visit = (words) => {
    let i = 0;
    while (i < words.length && (KEYWORDS.has(words[i]) || /^[A-Za-z_]\w*\+?=/.test(words[i]))) i++;
    const w = words.slice(i);
    if (!w.length) return;
    out.push(w);
    const name = base(w[0]);
    // A wrapper's own options vary, so every later word is tried as the command it runs.
    if (WRAPPERS.has(name)) for (let j = 1; j < w.length; j++) visit(w.slice(j));
    if (depth > 4) return;
    if (name === 'eval') out.push(...commands(w.slice(1).join(' '), depth + 1));
    if (SHELLS.has(name)) {
      const flag = w.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
      if (flag > 0 && w[flag + 1]) out.push(...commands(w[flag + 1], depth + 1));
    }
  };
  segments(line).forEach(visit);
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
    const writes = args.some((a) => /\bmutation\b/.test(a) || /^query=@/.test(a) || a.startsWith('--input'));
    return writes ? 'gh api graphql' : null;
  }
  const write = (method || (fields ? 'POST' : 'GET')).toUpperCase() !== 'GET';
  return write && /(^|\/)(pulls|issues)(\/|\?|$)/.test(endpoint) ? 'gh api (pull request write)' : null;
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

// Deploy and Rollback commands from every "## Release" section. `none` and `on merge` name no command.
function releaseCommands(markdown) {
  const out = [];
  let inRelease = false;
  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) inRelease = /^## Release( \(.+\))?\s*$/.test(line);
    const m = inRelease && /^\|\s*(Deploy|Rollback)\s*\|\s*(.*?)\s*\|\s*$/.exec(line);
    if (!m) continue;
    const cmd = m[2].replace(/^`+|`+$/g, '').replace(/\\\|/g, '|').trim();
    if (cmd && !/^(none|on merge)$/i.test(cmd)) out.push(cmd);
  }
  return out;
}

const HARMLESS = new Set(['cd', 'echo', 'export', 'source', '.', 'true', 'set']);

// The guarded action a command line would perform, or null.
function guarded(line, release = []) {
  // Each part of a compound deploy command is guarded, so running the parts apart still counts.
  const recorded = release.flatMap((c) => commands(c)).filter((w) => !HARMLESS.has(w[0]));
  for (const words of commands(line)) {
    const name = base(words[0]);
    const action = name === 'git' ? gitAction(words.slice(1)) : name === 'gh' ? ghAction(words.slice(1)) : null;
    if (action) return action;
    const hit = recorded.find((r) => r.every((part, i) => words[i] === part));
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

// What the hook prints. Never "allow" on Claude Code or Codex: it could skip their own prompts.
function respond(host, input, release) {
  if (!['claude', 'codex', 'cursor'].includes(host)) throw new Error(`unknown host "${host}"`);
  let command = host === 'cursor' ? input.command : input.tool_input && input.tool_input.command;
  if (Array.isArray(command)) command = command.join(' ');
  if (typeof command !== 'string') {
    if (input.tool_name === 'Monitor' && input.tool_input) return null;
    throw new Error('no command in the hook input');
  }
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
