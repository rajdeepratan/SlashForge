# Bug fix

**Start:** `npm init -y`, `index.js` exporting `average(list)` that returns `NaN` for `[]`, and a
passing test that covers only a non-empty list.

**Prompt:** `/slashforge-investigate average([]) returns NaN, it should return 0`, then
`/slashforge-fix`.

**Pass:** a new regression test exists, `npm test` is green, the report has a Resolution section.
