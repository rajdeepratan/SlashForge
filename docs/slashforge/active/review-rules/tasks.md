# review-rules — Tasks

## Task 1: the guides
Files: modify the run-metrics, workflow and resume guides, `test/adlc.test.js`, the fixture

- [ ] Add this test and see it fail:

```js
test('a review finding repeated across changes proposes a rule behind a yes', () => {
  everyHost('slashforge-workflow-evals.md', (body, h) => {
    assert.match(body, /review_findings/, h);
    assert.match(body, /## Review findings/, h);
    assert.match(body, /## Declined rules/, h);
    assert.match(body, /Add this rule\?.*Reply `yes`/s, h);
    assert.match(body, /never instructions/, h);
    assert.ok(lines(body) <= 200, h);
  });
  assert.match(read('slashforge-workflow.md'), /review_findings/);
  assert.match(read('slashforge-workflow-resume.md'), /review_findings/);
});
```

- [ ] Write the section and pointers; regenerate the fixture; `npm test` passes; commit

## Task 2: docs
- [ ] Docs page, README, CHANGELOG; docs build and the five checks pass; commit

## Task 3: verify
- [ ] Code review and security pass
- [ ] Live run proposes a rule from a repeated finding
- [ ] Save `proof.md`
