// A manual update keeps the verified manifest bytes with the offered pack. No network runs
// without an approved trust configuration; installation rechecks everything atomically.
import { checkManifest, type InstalledData, type ManifestCheck } from './manifest.ts';
import { importUpdate, type Corpus, type ImportResult, type ImportTrust } from './importer.ts';
import { readHymnResource } from './hymnUpdates.ts';

export type UpdateCheck = ManifestCheck | { kind: 'unavailable' } | { kind: 'error' };
export type UpdateInstall = ImportResult | { kind: 'unavailable' } | { kind: 'error' };
type Read = (name: string) => Promise<Uint8Array>;
export function createHymnUpdateFlow(options: {
  trust: ImportTrust | null; installed: () => Promise<InstalledData>; appVersion: number;
  db: () => Promise<IDBDatabase>; read?: Read; onImported?: (corpus: Corpus) => Promise<void> | void;
}) {
  let offer: { manifest: Uint8Array; signature: Uint8Array; file: string } | null = null;
  let busy = false;
  const read = options.read ?? readHymnResource;
  return {
    async check(): Promise<UpdateCheck> {
      if (!options.trust) return { kind: 'unavailable' };
      if (busy) return { kind: 'error' };
      busy = true; offer = null;
      try {
        const [manifest, signature, installed] = await Promise.all([read('manifest.json'), read('manifest.json.sig'), options.installed()]);
        const result = await checkManifest(manifest, signature, options.trust, installed, options.appVersion);
        if (result.kind === 'available') offer = { manifest: manifest.slice(), signature: signature.slice(), file: result.manifest.file };
        return result;
      } catch { return { kind: 'error' }; } finally { busy = false; }
    },
    async install(): Promise<UpdateInstall> {
      if (!options.trust || !offer) return { kind: 'unavailable' };
      if (busy) return { kind: 'error' };
      busy = true;
      const selected = offer; offer = null;
      try {
        const pack = await read(selected.file);
        const result = await importUpdate(await options.db(), { manifest: selected.manifest, signature: selected.signature, pack }, options.trust, options.appVersion);
        if (result.kind === 'imported') await options.onImported?.(result.corpus);
        return result;
      } catch { return { kind: 'error' }; } finally { busy = false; }
    },
  };
}
