// Backup model: Android's file schema uses signed 64-bit timestamps, not database IDs.
export interface BackupEntry { book: string; number: number }
export interface BackupFavourite extends BackupEntry { addedAt: bigint }
export interface BackupViewed extends BackupEntry { viewedAt: bigint }
export interface BackupSetlist { name: string; createdAt: bigint; entries: BackupEntry[] }
export interface BackupChord extends BackupEntry { chordPro: string; updatedAt: bigint }
export interface BackupCollection { name: string; createdAt: bigint; entries: BackupEntry[] }
export type BackupSetting =
  | { kind: 'string'; value: string; sourceUnquoted?: string }
  // Backup numeric settings: raw is a canonical Android JSON numeric lexeme.
  | { kind: 'number'; raw: string; sourceUnquoted?: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' };
export interface BackupContents {
  app: string;
  format: number;
  createdAt: bigint;
  favourites: BackupFavourite[];
  history: BackupViewed[];
  setlists: BackupSetlist[];
  chords: BackupChord[];
  settings: Map<string, BackupSetting>;
  collections: BackupCollection[];
}

export interface RestoreCounts { favourites: number; history: number; setlists: number; chords: number; collections: number; settings: number }
