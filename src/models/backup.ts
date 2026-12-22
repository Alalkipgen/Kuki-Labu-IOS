// Backup models: field names follow Android Backup. Encoding and parsing are separate work (W-4).
export interface BackupEntry { book: string; number: number }
export interface BackupFavourite extends BackupEntry { addedAt: number }
export interface BackupViewed extends BackupEntry { viewedAt: number }
export interface BackupSetlist { name: string; createdAt: number; entries: BackupEntry[] }
export interface BackupChords extends BackupEntry { chordPro: string; updatedAt: number }
export interface BackupCollection { name: string; createdAt: number; entries: BackupEntry[] }
export interface BackupContents {
  app: string;
  format: number;
  createdAt: number;
  favourites: BackupFavourite[];
  history: BackupViewed[];
  setlists: BackupSetlist[];
  chords: BackupChords[];
  settings: Record<string, boolean | number | string>;
  collections: BackupCollection[];
}
