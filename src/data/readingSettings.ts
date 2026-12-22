// Reader settings: read the Android chorus preference from the separate user database.
import { DEFAULT_SETTINGS } from '../models/settings.ts';
import { transact } from './db.ts';

export async function readRepeatChorusFull(db: IDBDatabase): Promise<boolean> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('repeat_chorus_full'))).result;
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.repeat_chorus_full;
}
