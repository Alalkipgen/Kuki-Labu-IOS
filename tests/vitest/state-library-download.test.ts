import { describe, expect, it, vi } from 'vitest';
import { downloadLibraryHymns } from '../../src/state/libraryDownload.ts';
import type { HymnUpdateAdapter, HymnUpdateCheck } from '../../src/models/hymnUpdateAdapter.ts';

const available = { kind: 'available', manifest: {} } as HymnUpdateCheck;
function adapter(result: HymnUpdateCheck, installed = 'imported'): HymnUpdateAdapter {
  return { check: vi.fn(async () => result), install: vi.fn(async () => ({ kind: installed })) };
}

describe('Library first download', () => {
  it('checks first and installs only an available update', async () => {
    const flow = adapter(available);
    expect(await downloadLibraryHymns(flow)).toBe('imported');
    expect(flow.check).toHaveBeenCalledOnce();
    expect(flow.install).toHaveBeenCalledOnce();
    expect(vi.mocked(flow.check).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(flow.install).mock.invocationCallOrder[0]);
  });
  it.each(['upToDate', 'unavailable', 'needsAppUpdate'] as const)('reports %s without installing', async (kind) => {
    const flow = adapter({ kind } as HymnUpdateCheck);
    expect(await downloadLibraryHymns(flow)).toBe(kind);
    expect(flow.install).not.toHaveBeenCalled();
  });
  it.each(['error', 'invalid', 'notSigned'] as const)('reports a %s check as retryable', async (kind) => {
    const flow = adapter({ kind });
    expect(await downloadLibraryHymns(flow)).toBe('error');
    expect(flow.install).not.toHaveBeenCalled();
  });
  it('makes failed and thrown check/install results retryable', async () => {
    expect(await downloadLibraryHymns(adapter(available, 'refused'))).toBe('error');
    expect(await downloadLibraryHymns(adapter(available, 'unavailable'))).toBe('error');
    expect(await downloadLibraryHymns(adapter(available, 'upToDate'))).toBe('upToDate');
    expect(await downloadLibraryHymns({ check: vi.fn().mockRejectedValue(new Error()), install: vi.fn() })).toBe('error');
    expect(await downloadLibraryHymns({ check: vi.fn().mockResolvedValue(available), install: vi.fn().mockRejectedValue(new Error()) })).toBe('error');
  });
});
