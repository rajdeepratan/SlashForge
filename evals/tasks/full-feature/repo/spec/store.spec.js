const { test } = require('node:test');
const assert = require('node:assert');
const store = require('../src/store.js');

test('set then get returns the value', () => {
  store.clear();
  store.set('a', 1);
  assert.equal(store.get('a'), 1);
});
