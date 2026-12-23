// Local-only reminder metadata. A fingerprint avoids retaining a second copy of the backup.
import { transact } from './db.ts';
import { exportBackup } from './backupIO.ts';

const KEY = 'web_backup_reminder';
export const REMINDER_INTERVAL = 30 * 24 * 60 * 60 * 1000;
export type ReminderRecord = { enabled: boolean; saved: string | null; dirtySince: number | null; lastBackup: number | null };
export type ReminderView = { enabled: boolean; due: boolean };
const fresh = (): ReminderRecord => ({ enabled: true, saved: null, dirtySince: null, lastBackup: null });

// Backup's createdAt is the export time, not a user change. Normalize only that field.
export function canonicalBackup(text: string): string {
  return text.replace(/^(\s*"createdAt":\s*)-?\d+(,\s*)$/m, '$10$2');
}
export async function fingerprint(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalBackup(text));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export function hasUserData(text: string): boolean {
  const data = JSON.parse(text) as Record<string, unknown>;
  return ['favourites', 'history', 'setlists', 'chords', 'collections'].some((key) => Array.isArray(data[key]) && (data[key] as unknown[]).length > 0)
    || (typeof data.settings === 'object' && data.settings !== null && Object.keys(data.settings).length > 0);
}
export function reminderView(record: ReminderRecord, now: number): ReminderView {
  const since = record.lastBackup ?? record.dirtySince;
  return { enabled: record.enabled, due: record.enabled && record.dirtySince !== null && since !== null && now - since >= REMINDER_INTERVAL };
}
async function update(db: IDBDatabase, fn: (record: ReminderRecord) => ReminderRecord): Promise<ReminderRecord> {
  const result = { record: fresh() };
  await transact(db, 'settings', 'readwrite', (tx) => {
    const settings = tx.objectStore('settings'), request = settings.get(KEY);
    request.onsuccess = () => { result.record = fn({ ...fresh(), ...request.result }); settings.put(result.record, KEY); };
  });
  return result.record;
}
export async function observeBackup(db: IDBDatabase, now: number): Promise<ReminderView> {
  const text = await exportBackup(db, 0), current = await fingerprint(text), nonempty = hasUserData(text);
  const record = await update(db, (old) => {
    if (old.saved === null) return { ...old, dirtySince: nonempty ? old.dirtySince ?? now : null };
    return { ...old, dirtySince: current === old.saved ? null : old.dirtySince ?? now };
  });
  return reminderView(record, now);
}
export async function setReminderEnabled(db: IDBDatabase, enabled: boolean, now: number): Promise<ReminderView> {
  return reminderView(await update(db, (old) => ({ ...old, enabled })), now);
}
export async function markBackupSaved(db: IDBDatabase, backup: string, now: number): Promise<void> {
  const saved = await fingerprint(backup);
  await update(db, (old) => ({ ...old, saved, lastBackup: now, dirtySince: null }));
}
