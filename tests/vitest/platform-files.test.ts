import { afterEach, expect, it, vi } from 'vitest';
import { shareSetlist } from '../../src/platform/files.ts';

afterEach(() => vi.unstubAllGlobals());

it('treats native share cancellation as a clean cancellation', async () => {
  const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
  vi.stubGlobal('navigator', { canShare: () => true, share });
  await expect(shareSetlist('{"name":"Synthetic"}')).resolves.toBeUndefined();
  expect(share).toHaveBeenCalledOnce();
});

it('propagates other native share errors', async () => {
  const failure = new DOMException('unavailable', 'NotAllowedError');
  vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(failure) });
  await expect(shareSetlist('{"name":"Synthetic"}')).rejects.toBe(failure);
});
