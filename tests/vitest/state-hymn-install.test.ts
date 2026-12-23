import { describe, expect, it, vi } from 'vitest';
import { installHymns } from '../../src/state/hymnInstall.ts';

const adapter = (kind: string) => ({ check: async () => ({ kind: 'upToDate' as const }), install: async () => ({ kind }) });

describe('hymn update install', () => {
  it('measures storage again after an import and leaves it alone otherwise', async () => {
    const estimate = vi.fn(async () => 2048);
    await expect(installHymns(adapter('imported'), estimate)).resolves.toEqual({ phase: 'imported', usage: 2048 });
    await expect(installHymns(adapter('refused'), estimate)).resolves.toEqual({ phase: 'refused', usage: undefined });
    expect(estimate).toHaveBeenCalledTimes(1);
  });
});
