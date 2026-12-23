// Stored look: Android's `ui_style` and `theme` names, unparsed, so restores keep unknown values.
import { transact } from './db.ts';

export async function readLook(db: IDBDatabase): Promise<{ style: string | null; theme: string | null }> {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { style: store.get('ui_style'), theme: store.get('theme') };
  });
  const text = (value: unknown) => typeof value === 'string' ? value : null;
  return { style: text(requests.style.result), theme: text(requests.theme.result) };
}
