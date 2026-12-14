'use strict';

// Truncates text to max characters, ending with "..." when it was cut.
// Throws a TypeError when text is not a string. max must be at least 3.
function truncate(text, max) {
  if (typeof text !== 'string') throw new TypeError('text must be a string');
  if (max < 3) throw new RangeError('max must be at least 3');
  return text.length <= max ? text : text.slice(0, max - 3) + '...';
}

module.exports = { truncate };
