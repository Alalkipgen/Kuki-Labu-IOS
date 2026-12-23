import type { EntryKey } from './hymn.ts';
export interface Favourite extends EntryKey { addedAt: number }
export interface Collection { id: number; syncId: string; name: string; createdAt: number }
export interface CollectionItem extends EntryKey { collectionId: number }
export interface SavedRows { favourites: Favourite[]; collections: Collection[]; items: CollectionItem[] }
export type SavedUndo =
  | { kind: 'favourite'; favourite: Favourite; items: CollectionItem[] }
  | { kind: 'collection'; collection: Collection; items: CollectionItem[] }
  | { kind: 'item'; item: CollectionItem };
export interface SavedAdapter {
  read(): Promise<SavedRows>;
  add(key: EntryKey): Promise<void>;
  remove(key: EntryKey): Promise<SavedUndo | null>;
  create(name: string): Promise<number | null>;
  rename(id: number, name: string): Promise<boolean>;
  deleteCollection(id: number): Promise<SavedUndo | null>;
  addTo(id: number, key: EntryKey): Promise<void>;
  removeFrom(id: number, key: EntryKey): Promise<SavedUndo | null>;
  undo(value: SavedUndo): Promise<void>;
}
