// Storage persistence (docs/PLAN.md §3): ask Safari not to evict this origin's data. A refusal is
// normal before Safari 17 or outside the Home Screen app, so nothing may depend on it.
export type Persistence = 'persisted' | 'bestEffort' | 'unsupported';
export type PersistenceApi = Partial<Pick<StorageManager, 'persist' | 'persisted'>>;

export async function requestPersistence(
  storage: PersistenceApi | undefined = globalThis.navigator?.storage,
): Promise<Persistence> {
  if (!storage?.persist || !storage.persisted) return 'unsupported';
  try {
    if (await storage.persisted()) return 'persisted';
    return (await storage.persist()) ? 'persisted' : 'bestEffort';
  } catch {
    return 'bestEffort';
  }
}
