// Library first download: use the same reader-started update adapter as Settings (W-11).
import type { HymnUpdateAdapter } from '../models/hymnUpdateAdapter.ts';

export type LibraryDownloadResult = 'imported' | 'upToDate' | 'unavailable' | 'needsAppUpdate' | 'error';

export async function downloadLibraryHymns(adapter: HymnUpdateAdapter): Promise<LibraryDownloadResult> {
  try {
    const checked = await adapter.check();
    if (checked.kind === 'available') {
      const installed = await adapter.install();
      return installed.kind === 'imported' || installed.kind === 'upToDate' ? installed.kind : 'error';
    }
    if (checked.kind === 'upToDate' || checked.kind === 'unavailable' || checked.kind === 'needsAppUpdate') return checked.kind;
  } catch { /* The button remains retryable when the check or install fails. */ }
  return 'error';
}
