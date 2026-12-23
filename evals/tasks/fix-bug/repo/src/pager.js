'use strict';

// Returns the items on a 1-based page.
function page(items, pageNumber, pageSize) {
  const start = pageNumber * pageSize;
  return items.slice(start, start + pageSize);
}

module.exports = { page };
