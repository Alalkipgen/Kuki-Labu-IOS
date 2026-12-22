// Composition root (docs/ARCHITECTURE.md §5). Screens arrive in Phase 3; until then the boot
// outcome is reported as data attributes on <html>, which carry no UI text.
import { hymnsSchema, openDatabase } from './data/db.ts';
import { loadCorpus } from './data/importer.ts';
import { detectDisplayMode } from './platform/env.ts';
import { requestPersistence } from './platform/persist.ts';
import { registerServiceWorker } from './platform/swRegister.ts';

async function boot(): Promise<void> {
  const root = document.documentElement;
  const mode = detectDisplayMode();
  root.dataset.mode = mode;
  // Only the Home Screen app keeps a corpus worth protecting from eviction.
  if (mode === 'homeScreen') void requestPersistence();
  try {
    const corpus = await loadCorpus(await openDatabase(hymnsSchema));
    root.dataset.hymns = String(corpus?.records.length ?? 0);
    root.dataset.boot = 'ready';
  } catch {
    root.dataset.boot = 'failed';
  }
}

void boot();
void registerServiceWorker();
