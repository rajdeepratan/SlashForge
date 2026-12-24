# release-withdraw — Tasks

## Task 1: the withdraw flow
Files: modify the release guide and command file, `test/adlc.test.js`, the fixture

- [x] Add this test and see it fail:

```js
test('release records a withdrawal behind a yes and leaves tags alone', () => {
  everyHost('slashforge-workflow-release.md', (body, h) => {
    const w = body.slice(body.indexOf('## Withdraw'), body.indexOf('## What this flow never does'));
    assert.match(w, /Withdrawn <date>: <reason>\. Rolled back to <version>\./, h);
    assert.match(w, /Reply `yes`/, h);
    assert.match(w, /Never move or delete a tag/, h);
    assert.match(w, /change nothing/, h);
    assert.match(body, /changelog entry, dated/, h);
    assert.ok(lines(body) <= 200, h);
  });
  assert.match(render(path.join('slashforge', 'release.md'), 'claude'), /withdraw <version>/);
});
```

- [x] Write the Withdraw section, the dated entry and the argument
- [x] Regenerate the fixture; `npm test` passes; commit

## Task 2: docs
- [x] Release docs page, README, CHANGELOG; docs build and the five checks pass; commit

## Task 3: verify
- [x] Code review and security pass
- [x] Live run records a withdrawal and leaves the tags as they were
- [x] Save `proof.md`
