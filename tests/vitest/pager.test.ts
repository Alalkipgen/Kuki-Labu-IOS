import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EDGE_PX, startsPager } from '../../src/ui/components/pager.ts';
import { shareText } from '../../src/platform/shareText.ts';

// A stand-in for DOM elements: `closest` answers whether the press began inside a control.
class FakeElement { constructor(readonly control: boolean) {} closest(): object | null { return this.control ? {} : null; } }
const press = (control: boolean) => new FakeElement(control) as unknown as EventTarget;
const original = (globalThis as { Element?: unknown }).Element;
beforeAll(() => { (globalThis as { Element?: unknown }).Element = FakeElement; });
afterAll(() => { (globalThis as { Element?: unknown }).Element = original; });

describe('category pager (W-137)', () => {
  it('starts on page content past the iOS back-swipe edge', () => {
    expect(startsPager(press(false), EDGE_PX)).toBe(true);
    expect(startsPager(press(false), 200)).toBe(true);
  });
  it('leaves the left edge, controls and non-elements alone', () => {
    expect(EDGE_PX).toBe(28);
    expect(startsPager(press(false), EDGE_PX - 1)).toBe(false);
    expect(startsPager(press(true), 200)).toBe(false);
    expect(startsPager(null, 200)).toBe(false);
  });
});

describe('share text (W-137)', () => {
  it('shares, treats a dismissed sheet as no error and reports a missing share sheet', async () => {
    const share = vi.fn(async () => {});
    expect(await shareText('1. Title', share)).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: '1. Title' });
    expect(await shareText('x', async () => { throw new DOMException('cancelled', 'AbortError'); })).toBe('cancelled');
    expect(await shareText('x', undefined)).toBe('unsupported');
    await expect(shareText('x', async () => { throw new DOMException('denied', 'NotAllowedError'); })).rejects.toThrow('denied');
  });
});
