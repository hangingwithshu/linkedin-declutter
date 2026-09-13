const test = require('node:test');
const assert = require('node:assert/strict');
const { isFilterableLabel } = require('../src/matcher.js');
const { SUGGESTION_PATTERNS } = require('../src/patterns.js');

test('matches a known suggestion label', () => {
  assert.equal(isFilterableLabel('Recommended for you', SUGGESTION_PATTERNS), true);
});

test('does not match an organic post label', () => {
  assert.equal(isFilterableLabel('Jane Doe and 3 others liked this', SUGGESTION_PATTERNS), false);
});

test('matches case-insensitively', () => {
  assert.equal(isFilterableLabel('PROMOTED', SUGGESTION_PATTERNS), true);
});

test('matches a pattern as a substring within a longer label', () => {
  assert.equal(isFilterableLabel('Suggested for you because you follow Jane', SUGGESTION_PATTERNS), true);
});

test('does not match an empty label', () => {
  assert.equal(isFilterableLabel('', SUGGESTION_PATTERNS), false);
});

test('matches against a pattern list entry with non-lowercase characters', () => {
  assert.equal(isFilterableLabel('Promoted', ['Sponsored', 'Promoted']), true);
});

test('matches a "Followed by" connection label', () => {
  assert.equal(isFilterableLabel('Followed by Jane Doe', SUGGESTION_PATTERNS), true);
});
