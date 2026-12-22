import { describe, expect, it } from 'vitest';
import { find, windowSnippet } from '../../src/domain/snippet';
describe('search snippet', () => {
  it('selects whole phrase before token fallback and uses UTF-16 offsets', () => {
    expect(find(['qux only', '😀 qux zor'], 'qux zor', {})).toEqual({ line: '😀 qux zor', spans: [{ start: 3, endExclusive: 10 }] });
    expect(find(['qux x zor'], 'qux zor', {})?.spans).toEqual([{ start: 0, endExclusive: 3 }, { start: 6, endExclusive: 9 }]);
  });
  it('windows at word boundary and keeps shifted ranges', () => {
    expect(windowSnippet('one two three four five six seven qux', [{ start: 33, endExclusive: 36 }], 8)).toEqual({ line: '…six seven qux', spans: [{ start: 10, endExclusive: 13 }] });
  });
});
