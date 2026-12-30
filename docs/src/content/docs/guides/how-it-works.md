---
title: How it works
description: The pieces, the ten phases of a change, and which command to run when.
---

SlashForge is a set of instructions your coding agent follows. There is no server and no background
process: the commands are Markdown files, and your agent does the work.

## The pieces

<ol class="flow">
<li><strong>Install, once per machine</strong><span><code>npx slashforge</code> copies the commands, skills and guides into your home folder.</span></li>
<li><strong>Set up, once per repo</strong><span><code><span data-cmd="setup">/slashforge-setup</span></code> reads your code, asks questions and writes your agent's configuration and the spec home. It ends with a security scan you can skip.</span></li>
<li><strong>Work, every change</strong><span>A command reads its guides, then your repo's configuration and specs, and follows them.</span></li>
<li><strong>Keep the record</strong><span>Plans, tasks and reports stay in <code>docs/slashforge/</code>, where you review them like code.</span></li>
</ol>

The exact files are on [Folder structure](/slashforge/guides/folder-structure).

## A change, start to finish

This is what `/slashforge-code` does. At the four steps marked **You decide** it stops and waits for you.

<ol class="flow flow--phases">
<li><strong>1. Intake</strong><span>Agree what to build.</span></li>
<li><strong>2. Plan</strong><span>Write the plan and task list.</span></li>
<li class="flow__gate"><strong>3. Confirm</strong><em>You decide</em><span>Approve the plan or change it.</span></li>
<li class="flow__gate"><strong>4. Branch</strong><em>You decide</em><span>Current branch or a new one.</span></li>
<li><strong>5. Implement</strong><span>Write the code, tests first.</span></li>
<li><strong>6. Verify</strong><span>Lint, tests and build must pass, and each success criterion's proof is saved.</span></li>
<li><strong>7. Review</strong><span>A reviewer agent checks the diff, and changed dependency files are audited.</span></li>
<li class="flow__gate"><strong>8. Push and PR</strong><em>You decide</em><span>Target branch and reviewers.</span></li>
<li><strong>9. PR feedback</strong><span>Work through review comments.</span></li>
<li class="flow__gate"><strong>10. Cleanup</strong><em>You decide</em><span>Delete the branch, archive the specs. A repeated review mistake becomes a rule if you say yes.</span></li>
</ol>

`-quick` keeps all four stops and shortens the steps between them. See
[`/slashforge-code`](/slashforge/commands/slashforge-code).

## Which command when

<ol class="flow">
<li><strong>Start</strong><span><code><span data-cmd="setup">/slashforge-setup</span></code>, once per repo.</span></li>
<li><strong>Change</strong><span><code><span data-cmd="code">/slashforge-code</span></code> takes an idea to a merged PR.</span></li>
<li><strong>Release</strong><span><code><span data-cmd="release">/slashforge-release</span></code> creates the version and tag.</span></li>
<li><strong>Something broke</strong><span><code><span data-cmd="investigate">/slashforge-investigate</span></code> finds the cause without changing code.</span></li>
<li><strong>Fix it</strong><span><code><span data-cmd="fix">/slashforge-fix</span></code> writes a failing test, then the fix. Then release again.</span></li>
</ol>

## Which command do I use?

| You want to | Run |
| --- | --- |
| Prepare a repo for the first time | [`/slashforge-setup`](/slashforge/commands/slashforge-setup) |
| Build or change something | [`/slashforge-code`](/slashforge/commands/slashforge-code), with `-quick` for a small change |
| Understand a bug before touching it | [`/slashforge-investigate`](/slashforge/commands/slashforge-investigate) |
| Fix a bug you have investigated | [`/slashforge-fix`](/slashforge/commands/slashforge-fix) |
| Continue an interrupted run | [`/slashforge-resume`](/slashforge/commands/slashforge-resume) |
| Review a pull request | [`/slashforge-review-pr`](/slashforge/commands/slashforge-review-pr) |
| Add tests to existing code | [`/slashforge-test`](/slashforge/commands/slashforge-test) |
| Restructure code without changing behaviour | [`/slashforge-refactor`](/slashforge/commands/slashforge-refactor) |
| Create a version and tag | [`/slashforge-release`](/slashforge/commands/slashforge-release) |
| Check the codebase for security holes | [`/slashforge-security`](/slashforge/commands/slashforge-security) |
