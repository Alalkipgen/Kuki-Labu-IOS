// Storage: the two IndexedDB databases and a small promise wrapper (docs/ARCHITECTURE.md §6).
// Hymn data and user data never share a database; rows key on a book and number (W-4).
export interface IndexSchema { name: string; keyPath: string | string[]; unique?: boolean }
export interface StoreSchema { name: string; keyPath?: string | string[]; autoIncrement?: boolean; indexes?: readonly IndexSchema[] }
export interface DatabaseSchema { name: string; version: number; stores: readonly StoreSchema[] }
const entryKey = ['bookId', 'number'];

export const hymnsSchema: DatabaseSchema = { name: 'kuki-hymns', version: 1, stores: [
  { name: 'meta' },
  { name: 'books', keyPath: 'id' },
  { name: 'songs', keyPath: 'id' },
  { name: 'entries', keyPath: entryKey, indexes: [{ name: 'bySong', keyPath: 'songId' }] },
  { name: 'search', keyPath: entryKey },
] };

export const userSchema: DatabaseSchema = { name: 'kuki-user', version: 1, stores: [
  { name: 'favourites', keyPath: entryKey, indexes: [{ name: 'byAdded', keyPath: 'addedAt' }] },
  { name: 'history', keyPath: entryKey, indexes: [{ name: 'byViewed', keyPath: 'viewedAt' }] },
  { name: 'setlists', keyPath: 'id', autoIncrement: true, indexes: [{ name: 'bySyncId', keyPath: 'syncId', unique: true }] },
  { name: 'setlistItems', keyPath: ['setlistId', ...entryKey], indexes: [{ name: 'bySetlist', keyPath: 'setlistId' }] },
  { name: 'collections', keyPath: 'id', autoIncrement: true, indexes: [{ name: 'bySyncId', keyPath: 'syncId', unique: true }] },
  { name: 'collectionItems', keyPath: ['collectionId', ...entryKey], indexes: [{ name: 'byCollection', keyPath: 'collectionId' }] },
  { name: 'userChords', keyPath: entryKey },
  { name: 'settings' },
] };

function createStores(db: IDBDatabase, stores: readonly StoreSchema[]): void {
  for (const { name, keyPath, autoIncrement, indexes } of stores) {
    const store = db.createObjectStore(name, { keyPath, autoIncrement });
    for (const index of indexes ?? []) store.createIndex(index.name, index.keyPath, { unique: index.unique });
  }
}

// `gone` runs once the connection is unusable: closed for another page's upgrade, or closed by the
// browser itself (storage pressure, Safari dropping a backgrounded page's handle).
export function openDatabase(schema: DatabaseSchema, factory: IDBFactory = indexedDB, gone?: () => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const request = factory.open(schema.name, schema.version);
    request.onupgradeneeded = (event) => {
      // Later schema versions add their own step here; version 1 creates everything.
      if (event.oldVersion < 1) createStores(request.result, schema.stores);
    };
    request.onblocked = () => { settled = true; reject(new Error('Storage upgrade is blocked by another open page')); };
    request.onerror = () => { settled = true; reject(request.error); };
    request.onsuccess = () => {
      const db = request.result;
      if (settled) { db.close(); return; }
      db.onversionchange = () => { db.close(); gone?.(); };
      db.onclose = () => gone?.();
      resolve(db);
    };
  });
}

// One connection per database for the page, opened on first use. A failed open or a connection
// that is gone is forgotten, so the next use opens a fresh one instead of failing until a reload.
export function sharedDatabase(schema: DatabaseSchema, factory?: IDBFactory): () => Promise<IDBDatabase> {
  let open: Promise<IDBDatabase> | undefined;
  return () => {
    if (open) return open;
    const current: Promise<IDBDatabase> = openDatabase(schema, factory, () => { if (open === current) open = undefined; })
      .catch((error: unknown) => { if (open === current) open = undefined; throw error; });
    return (open = current);
  };
}

// Connects a page's stores once their database opens. A failed first open marks them unavailable
// and the returned retry, run on the next use, opens again and connects them. A retry while an
// open is in flight shares it, and once connected it does nothing: a reload is never needed.
export function connectWhenOpen(open: () => Promise<IDBDatabase>, connect: () => void, fail: () => void): () => Promise<void> {
  let connected = false;
  let pending: Promise<void> | undefined;
  const attempt = (): Promise<void> => {
    if (connected) return Promise.resolve();
    pending ??= open().then(() => { connected = true; connect(); }, () => { fail(); })
      .finally(() => { pending = undefined; });
    return pending;
  };
  void attempt();
  return attempt;
}

// One transaction: resolves only after commit; any error leaves every store unchanged.
// The work must queue its requests synchronously: Safari commits a transaction that waits
// on any other promise (AGENTS.md §6).
export function transact<T>(db: IDBDatabase, stores: string | string[], mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => T): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result: T;
    let failure: unknown;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('Storage transaction was aborted'));
    try {
      result = work(tx);
      if (typeof (result as { then?: unknown } | undefined)?.then === 'function') {
        (result as PromiseLike<unknown>).then(undefined, () => {});
        throw new TypeError('Transaction work must be synchronous');
      }
    } catch (error) {
      failure = error;
      tx.abort();
    }
  });
}
