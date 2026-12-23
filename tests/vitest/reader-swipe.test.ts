import { describe, expect, it } from 'vitest';
import { endSwipe, moveSwipe, startSwipe } from '../../src/state/readerSwipe';

describe('reader pointer swipe', () => {
  it('ignores taps and locks a vertical gesture to scrolling', () => {
    const start = startSwipe(100, 100, 0);
    expect(moveSwipe(start, 103, 104, 10, 320, true, true).axis).toBe('pending');
    const vertical = moveSwipe(start, 105, 130, 20, 320, true, true);
    expect(vertical.axis).toBe('vertical');
    expect(moveSwipe(vertical, 20, 130, 30, 320, true, true).offset).toBe(0);
    expect(endSwipe(vertical, 30, 320, true, true)).toBe(0);
  });
  it('follows, settles, and resists a missing neighbour', () => {
    const start = startSwipe(300, 100, 0);
    const far = moveSwipe(start, 175, 100, 500, 320, true, true);
    expect(far.offset).toBe(-125);
    expect(endSwipe(far, 700, 320, true, true)).toBe(1);
    const blocked = moveSwipe(start, 100, 100, 500, 320, true, false);
    expect(blocked.offset).toBeCloseTo(-38.4, 4);
    expect(endSwipe(blocked, 500, 320, true, false)).toBe(0);
  });
  it('commits a fresh same-direction fling, but not stale or reversed velocity', () => {
    const start = startSwipe(100, 100, 0);
    const fling = moveSwipe(start, 80, 100, 20, 320, true, true);
    expect(endSwipe(fling, 25, 320, true, true)).toBe(1);
    expect(endSwipe(fling, 200, 320, true, true)).toBe(0);
    const reversed = moveSwipe(fling, 85, 100, 30, 320, true, true);
    expect(endSwipe(reversed, 31, 320, true, true)).toBe(0);
  });
});
