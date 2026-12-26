// Storage: separation, atomicity and book-number keys on an in-memory IndexedDB. Synthetic rows only.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { connectWhenOpen, hymnsSchema, openDatabase, sharedDatabase, transact, userSchema } from '../../src/data/db.ts';

const names = (list: DOMStringList) => Array.from(list).sort();
async function openBoth(factory = new IDBFactory() as unknown as globalThis.IDBFactory) {
  return { factory, hymns: await openDatabase(hymnsSchema, factory), user: await openDatabase(userSchema, factory) };
}
async function all(db: IDBDatabase, store: string): Promise<unknown[]> {
  const request = await transact(db, store, 'readonly', (tx) => tx.objectStore(store).getAll());
  return request.result;
}

describe('separation', () => {
  it('creates the documented stores, keys and indexes in two databases', async () => {
    const { hymns, user } = await openBoth();
    expect(hymns.name).toBe('kuki-hymns');
    expect(user.name).toBe('kuki-user');
    expect(names(hymns.objectStoreNames)).toEqual(['books', 'entries', 'meta', 'search', 'songs']);
    expect(names(user.objectStoreNames)).toEqual(['collectionItems', 'collections', 'favourites', 'history',
      'setlistItems', 'setlists', 'settings', 'userChords']);
    for (const schema of [hymnsSchema, userSchema]) {
      const db = schema === hymnsSchema ? hymns : user;
      const tx = db.transaction(schema.stores.map((store) => store.name), 'readonly');
      for (const expected of schema.stores) {
        const store = tx.objectStore(expected.name);
        expect(store.keyPath).toEqual(expected.keyPath ?? null);
        expect(store.autoIncrement).toBe(expected.autoIncrement ?? false);
        expect(names(store.indexNames)).toEqual((expected.indexes ?? []).map((index) => index.name).sort());
        for (const index of expected.indexes ?? []) {
          expect(store.index(index.name).keyPath).toEqual(index.keyPath);
          expect(store.index(index.name).unique).toBe(index.unique ?? false);
        }
      }
    }
  });
  it('keeps user rows when the hymn database is deleted', async () => {
    const { factory, hymns, user } = await openBoth();
    await transact(user, 'favourites', 'readwrite', (tx) => tx.objectStore('favourites').put({ bookId: 'aa', number: 1, addedAt: 5 }));
    hymns.close();
    await new Promise((resolve, reject) => {
      const request = factory.deleteDatabase(hymnsSchema.name);
      request.onsuccess = resolve;
      request.onerror = reject;
    });
    expect(await all(user, 'favourites')).toHaveLength(1);
  });
});

describe('entry keys', () => {
  it('keeps the same number in two books as two rows', async () => {
    const { hymns, user } = await openBoth();
    for (const [db, store] of [[hymns, 'entries'], [hymns, 'search'], [user, 'favourites'], [user, 'history'], [user, 'userChords']] as const) {
      await transact(db, store, 'readwrite', (tx) => {
        tx.objectStore(store).put({ bookId: 'aa', number: 7, mark: 'old' });
        tx.objectStore(store).put({ bookId: 'bb', number: 7, mark: 'other' });
        tx.objectStore(store).put({ bookId: 'aa', number: 7, mark: 'new' });
      });
      expect(await all(db, store)).toEqual([{ bookId: 'aa', number: 7, mark: 'new' }, { bookId: 'bb', number: 7, mark: 'other' }]);
    }
  });
  it('keys list items by list, book and number', async () => {
    const { user } = await openBoth();
    await transact(user, 'setlistItems', 'readwrite', (tx) => {
      const store = tx.objectStore('setlistItems');
      store.put({ setlistId: 1, bookId: 'aa', number: 3, position: 0 });
      store.put({ setlistId: 1, bookId: 'bb', number: 3, position: 1 });
      store.put({ setlistId: 2, bookId: 'aa', number: 3, position: 0 });
    });
    const request = await transact(user, 'setlistItems', 'readonly', (tx) => tx.objectStore('setlistItems').index('bySetlist').getAll(1));
    expect(request.result).toHaveLength(2);
  });
});

describe('atomicity', () => {
  const put = (tx: IDBTransaction) => {
    tx.objectStore('favourites').put({ bookId: 'aa', number: 1, addedAt: 1 });
    tx.objectStore('history').put({ bookId: 'aa', number: 1, viewedAt: 1 });
  };
  const empty = async (db: IDBDatabase) => {
    expect(await all(db, 'favourites')).toEqual([]);
    expect(await all(db, 'history')).toEqual([]);
  };
  it('writes nothing when the work throws', async () => {
    const { user } = await openBoth();
    const work = transact(user, ['favourites', 'history'], 'readwrite', (tx) => { put(tx); throw new Error('stop'); });
    await expect(work).rejects.toThrow('stop');
    await empty(user);
  });
  it('writes nothing when a later request fails', async () => {
    const { user } = await openBoth();
    const work = transact(user, ['favourites', 'history', 'setlists'], 'readwrite', (tx) => {
      put(tx);
      tx.objectStore('setlists').add({ name: 'one', createdAt: 1, syncId: 'same' });
      tx.objectStore('setlists').add({ name: 'two', createdAt: 2, syncId: 'same' });
    });
    await expect(work).rejects.toMatchObject({ name: 'ConstraintError' });
    await empty(user);
    expect(await all(user, 'setlists')).toEqual([]);
  });
  it('writes nothing when a value cannot be stored', async () => {
    const { user } = await openBoth();
    const work = transact(user, ['favourites', 'history'], 'readwrite', (tx) => {
      put(tx);
      tx.objectStore('favourites').put({ bookId: 'aa', number: 2, bad: () => 0 });
    });
    await expect(work).rejects.toMatchObject({ name: 'DataCloneError' });
    await empty(user);
  });
  it('refuses asynchronous work and writes nothing', async () => {
    const { user } = await openBoth();
    const work = transact(user, ['favourites', 'history'], 'readwrite', async (tx) => { put(tx); });
    await expect(work).rejects.toThrow('synchronous');
    await empty(user);
  });
});

describe('versions', () => {
  it('refuses a database written by a newer app', async () => {
    const factory = new IDBFactory() as unknown as globalThis.IDBFactory;
    (await openDatabase({ ...userSchema, version: 2 }, factory)).close();
    await expect(openDatabase(userSchema, factory)).rejects.toMatchObject({ name: 'VersionError' });
  });
  it('closes its connection so another page can upgrade', async () => {
    const factory = new IDBFactory() as unknown as globalThis.IDBFactory;
    const old = await openDatabase(userSchema, factory);
    (await openDatabase({ ...userSchema, version: 2 }, factory)).close();
    expect(() => old.transaction('settings', 'readonly')).toThrow();
  });
  it('reports a blocked upgrade instead of waiting', async () => {
    const factory = new IDBFactory() as unknown as globalThis.IDBFactory;
    const holder = await new Promise<IDBDatabase>((resolve) => {
      const request = factory.open(userSchema.name, 1);
      request.onsuccess = () => resolve(request.result);
    });
    await expect(openDatabase({ ...userSchema, version: 2 }, factory)).rejects.toThrow('blocked');
    holder.close();
  });
});

describe('shared connection', () => {
  const fresh = () => new IDBFactory() as unknown as globalThis.IDBFactory;
  // What the browser does when it drops a connection on its own.
  const browserCloses = (db: IDBDatabase) => { db.close(); db.onclose?.call(db, new Event('close')); };
  const usable = async (db: IDBDatabase) => (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').count())).result;
  it('opens once and hands the same connection to every caller', async () => {
    const shared = sharedDatabase(userSchema, fresh());
    const [a, b] = await Promise.all([shared(), shared()]);
    expect(a).toBe(b);
    expect(await shared()).toBe(a);
  });
  it('forgets a failed open, so the next use tries again', async () => {
    const factory = fresh();
    (await openDatabase({ ...userSchema, version: 2 }, factory)).close();
    const shared = sharedDatabase(userSchema, factory);
    await expect(shared()).rejects.toMatchObject({ name: 'VersionError' });
    await new Promise<void>((resolve, reject) => {
      const request = factory.deleteDatabase(userSchema.name);
      request.onsuccess = () => resolve(); request.onerror = () => reject(request.error);
    });
    expect(await usable(await shared())).toBe(0);
  });
  it('reopens after the browser closes the connection', async () => {
    const shared = sharedDatabase(userSchema, fresh());
    const first = await shared();
    browserCloses(first);
    const second = await shared();
    expect(second).not.toBe(first);
    expect(await usable(second)).toBe(0);
  });
  it('reopens after closing for another page, without touching a newer connection', async () => {
    const factory = fresh();
    const shared = sharedDatabase(userSchema, factory);
    const first = await shared();
    await new Promise<void>((resolve, reject) => {
      const request = factory.deleteDatabase(userSchema.name);
      request.onsuccess = () => resolve(); request.onerror = () => reject(request.error);
    });
    expect(() => first.transaction('settings', 'readonly')).toThrow();
    const second = await shared();
    expect(second).not.toBe(first);
    // A late close event from the old connection leaves the new one in place.
    browserCloses(first);
    expect(await shared()).toBe(second);
    expect(await usable(second)).toBe(0);
  });
});

describe('connecting stores when the first open fails', () => {
  const fresh = () => new IDBFactory() as unknown as globalThis.IDBFactory;
  const usable = async (db: IDBDatabase) => (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').count())).result;
  // A factory whose first open fails, as when storage is briefly unavailable at launch.
  function failsOnce(factory: globalThis.IDBFactory): globalThis.IDBFactory {
    let failed = false;
    return { open: (name: string, version?: number) => {
      if (!failed) { failed = true; throw new DOMException('storage unavailable', 'UnknownError'); }
      return factory.open(name, version);
    } } as globalThis.IDBFactory;
  }
  it('marks the stores unavailable, then connects them on the next use', async () => {
    const shared = sharedDatabase(userSchema, failsOnce(fresh()));
    const log: string[] = [];
    const retry = connectWhenOpen(shared, () => log.push('connect'), () => log.push('unavailable'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log).toEqual(['unavailable']);
    await retry();
    expect(log).toEqual(['unavailable', 'connect']);
    expect(await usable(await shared())).toBe(0);
    await retry();
    expect(log).toEqual(['unavailable', 'connect']);
  });
  it('connects once however many uses retry together', async () => {
    const shared = sharedDatabase(userSchema, fresh());
    let connects = 0;
    const retry = connectWhenOpen(shared, () => { connects += 1; }, () => {});
    await Promise.all([retry(), retry(), retry()]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(connects).toBe(1);
  });
});
