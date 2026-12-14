const { test } = require('node:test');
const assert = require('node:assert');
const { page } = require('../src/pager.js');

test('an empty list has an empty page', () => {
  assert.deepEqual(page([], 1, 10), []);
});
