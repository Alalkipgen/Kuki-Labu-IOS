import type { EntryKey } from './hymn.ts';
export interface Setlist { id: number; syncId: string; name: string; createdAt: number }
export interface SetlistItem extends EntryKey { setlistId: number; position: number }
export interface SetlistRows { lists: Setlist[]; items: SetlistItem[] }
export interface SetlistsAdapter {
  read(): Promise<SetlistRows>;
  create(name: string): Promise<number | null>;
  rename(id: number, name: string): Promise<void>;
  remove(id: number): Promise<void>;
  add(id: number, key: EntryKey): Promise<void>;
  removeEntry(id: number, key: EntryKey): Promise<void>;
  move(id: number, from: number, to: number): Promise<void>;
  importList(name: string, keys: EntryKey[]): Promise<number>;
  share(text: string): Promise<void>;
}
