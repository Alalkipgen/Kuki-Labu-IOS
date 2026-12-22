import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageTrigrams, searchPhrase } from '../src/domain/searchIndex.ts';
import { looseningTokens, lyricText, matchedLyrics, rank } from '../src/domain/searchRank.ts';

const row = (bookId, number, title, first, writer, body) => ({
  summary: { id: 'same-song', bookId, number, title, firstLine: first }, title, first, writer, body,
});
test('search phrase: tier ordering and entry identity', () => {
  const rows = [row('a', 1, 'other', 'other', 'qux', 'zor qux'), row('b', 2, 'qux', 'other', '', 'qux zor')];
  assert.deepEqual(searchPhrase(rows, 'qux').map(({ summary, tier }) => [summary.bookId, summary.number, tier]), [['b', 2, 1], ['a', 1, 4]]);
  assert.deepEqual(searchPhrase(rows, 'ab'), []);
  assert.deepEqual(searchPhrase([], 'qux'), []);
});
test('search ranking: phrase fallback uses Android trigram minimum', () => {
  assert.deepEqual(looseningTokens('qux ab zor qux'), ['qux', 'zor']);
  assert.equal(lyricText('qux writer', 'writer'), 'qux');
  assert.equal(matchedLyrics('qux writer', 'writer', 'writer'), null);
  assert.deepEqual(rank([], ''), []);
  const rows = [row('a', 1, 'other', 'other', '', 'qux gap zor')];
  assert.equal(searchPhrase(rows, 'qux zor').length, 1);
  assert.equal(searchPhrase(rows, 'qux ab').length, 0);
});

test('search scoring: zero average cannot produce a non-finite denominator', () => {
  assert.equal(averageTrigrams([]), 1);
  assert.equal(averageTrigrams([0, 0]), 1);
  assert.equal(averageTrigrams([2, 4]), 3);
  const rows = [row('a', 1, 'other', 'other', '', '😀😁')];
  assert.equal(searchPhrase(rows, '😀😁').length, 1);
});
