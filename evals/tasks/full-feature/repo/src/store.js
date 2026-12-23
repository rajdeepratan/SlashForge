'use strict';

// A tiny in-memory key/value store. Entries never expire today.
const data = new Map();

function set(key, value) {
  data.set(key, value);
}

function get(key) {
  return data.get(key);
}

function clear() {
  data.clear();
}

module.exports = { set, get, clear };
