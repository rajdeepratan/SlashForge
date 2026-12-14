const { test } = require('node:test');
const assert = require('node:assert');
const { add } = require('../src/math.js');

test('add sums two numbers', () => {
  assert.equal(add(2, 3), 5);
});
