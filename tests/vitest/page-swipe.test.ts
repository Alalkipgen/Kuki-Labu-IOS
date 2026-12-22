import { describe, expect, it } from 'vitest';
import { follow, settle } from '../../src/domain/pageSwipe';

describe('page swipe', () => {
  it('follows allowed movement and resists unavailable neighbours', () => {
    expect(follow(0, -30, true, true, 100)).toBe(-30);
    expect(follow(0, -100, true, false, 100)).toBe(-12);
    expect(follow(-8, 4, true, false, 100)).toBe(-4);
  });
  it('commits only beyond the threshold or on a same-direction fling', () => {
    expect(settle(-34, 0, true, true, 100, 500)).toBe(0);
    expect(settle(-35, 0, true, true, 100, 500)).toBe(1);
    expect(settle(-10, 500, true, true, 100, 500)).toBe(0);
    expect(settle(-10, -500, true, false, 100, 500)).toBe(0);
  });
});
