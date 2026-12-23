// An import changes what this device stores, so the sheet's storage line is measured again.
import type { HymnUpdateAdapter } from '../models/hymnUpdateAdapter.ts';

export async function installHymns(adapter: HymnUpdateAdapter, estimate: () => Promise<number | null>) {
  const { kind } = await adapter.install();
  return { phase: kind, usage: kind === 'imported' ? await estimate() : undefined };
}
