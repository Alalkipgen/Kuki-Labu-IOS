// User models: rows key on a book and number, never a bare text ID (W-4).
import type { EntryKey } from './hymn';
export interface Favourite extends EntryKey { addedAt: number }
export interface Viewed extends EntryKey { viewedAt: number }
export interface Setlist { id: number; name: string; createdAt: number; syncId: string }
export interface SetlistItem extends EntryKey { setlistId: number; position: number }
export interface Collection { id: number; name: string; createdAt: number; syncId: string }
export interface CollectionItem extends EntryKey { collectionId: number }
export interface UserChords extends EntryKey { chordPro: string; updatedAt: number }
