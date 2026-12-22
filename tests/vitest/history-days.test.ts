import { describe, expect, it } from 'vitest';
import { dayOf, group } from '../../src/domain/historyDays';

describe('history days', () => {
  it('uses inclusive Android boundaries with signed 64-bit support', () => {
    expect(dayOf(2000n, 2000n, 1000n)).toBe('TODAY');
    expect(dayOf(1999n, 2000n, 1000n)).toBe('YESTERDAY');
    expect(dayOf(-31n, -10n, -30n)).toBe('EARLIER');
  });
  it('omits empty groups and keeps item order and book identities', () => {
    const items = [{ bookId: 'a', number: 1, viewedAt: 1 }, { bookId: 'b', number: 1, viewedAt: 3 }];
    expect(group(items, 2, 0)).toEqual([{ day: 'TODAY', items: [items[1]] }, { day: 'YESTERDAY', items: [items[0]] }]);
  });
});
