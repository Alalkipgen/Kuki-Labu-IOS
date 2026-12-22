import { describe, expect, it, vi } from 'vitest';
import { copyText } from '../../src/platform/clipboard.ts';

describe('copy link', () => {
  it('reports whether the text reached the clipboard', async () => {
    const writeText = vi.fn(async () => {});
    expect(await copyText('https://kuki-labu.pages.dev/', { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://kuki-labu.pages.dev/');
    expect(await copyText('x', { writeText: async () => { throw new DOMException('denied', 'NotAllowedError'); } })).toBe(false);
    expect(await copyText('x', undefined)).toBe(false);
  });
});
