# non-npm-audit — Tasks

## Task 1: the audit rules
Files: modify `templates/slashforge-workflow-security.md`, `test/spec-features.test.js`
Produces: the `Dependencies:` result lines named in the plan's Design

- [x] Add this test and see it fail:

```js
test('every changed dependency file gets a result or "not scanned"', () => {
  const body = read('slashforge-workflow-security.md');
  for (const f of ['pnpm-lock.yaml', 'npm-shrinkwrap.json', 'requirements', 'Cargo.lock', 'go.mod', 'Gemfile.lock']) {
    assert.ok(body.includes(f), f);
  }
  assert.match(body, /Any other dependency file.*not scanned/s);
  assert.match(body, /Never install/);
  assert.match(body, /failed run is never a pass/);
  assert.match(body, /pip-audit --no-deps --disable-pip/);
  assert.match(body, /empty temporary folder/);
  assert.match(body, /PR body/);
});
```

- [x] Rewrite Track A with the plan's table and rules; add acceptance to the gate
- [x] `npm test` passes; commit

## Task 2: point the flows at it
Files: the workflow, review-pr, request-review and review-pr command files; the fixture
Consumes: the `Dependencies:` result lines

- [x] Replace the npm-only wording; `grep -rn "npm audit" templates` shows it only in the security guide
- [x] Regenerate the fixture; `npm test` passes; commit

## Task 3: docs
- [ ] README, CHANGELOG, docs pages; docs build and the five checks pass; commit

## Task 4: verify
- [ ] Code review and security pass
- [ ] Live run: a `requirements.txt` change with `pip-audit` absent reports "not scanned"
- [ ] Save `proof.md`
