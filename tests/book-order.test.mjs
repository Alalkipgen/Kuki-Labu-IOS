import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, sorted } from '../src/domain/bookOrder.ts';
const book = (id, title) => ({ id, title, edition: null, rightsStatus: 'synthetic', hymnCount: 0 });
test('book order: rank, stable ties and no input mutation', () => {
  const books = [book('other-a', 'Zor'), book('other-b', 'zor'), book('HOUBUNG', 'Qux')];
  const result = sorted(books);
  assert.equal(rank(books[2]), 0);
  assert.deepEqual(result.map((value) => value.id), ['HOUBUNG', 'other-a', 'other-b']);
  assert.deepEqual(books.map((value) => value.id), ['other-a', 'other-b', 'HOUBUNG']);
});
