// Pack models: the JSON written by Android's tool/pack_data.py (data/pack/PackModels.kt),
// and the rows the importer derives from it (docs/ARCHITECTURE.md §6).
import type { EntryKey } from './hymn.ts';

export interface PackPerson { name: string; alsoKnownAs: string[] }
export interface PackWork {
  title: string; tune: string | null; meter: string | null; scripture: string | null;
  topics: string[]; writer: PackPerson | null; composer: PackPerson | null;
}
export interface PackSong {
  id: string; work: PackWork; title: string; firstLine: string; verses: string[][]; chorus: string[] | null;
  chorusAfterEachVerse: boolean; solfa: string | null; source: string; proofread: number; rights: string | null;
  status: string; key: string | null; chords: string[][] | null; chorusChords: string[] | null;
}
export interface PackEntry { number: number; songId: string }
export interface PackBook { id: string; title: string; edition: string | null; rightsStatus: string; entries: PackEntry[] }
export interface HymnPack {
  dataVersion: number; contentHash: string | null; packMode: string | null;
  normalization: Record<string, string>; books: PackBook[]; songs: PackSong[];
}

// `position` and `order` keep the pack's import order, which breaks search ties.
export interface BookRow {
  id: string; title: string; edition: string | null; rightsStatus: string; hymnCount: number;
  position: number; order: number[];
}
export interface EntryRecord extends EntryKey { songId: string }
export interface SearchRow extends EntryKey { title: string; first: string; writer: string; body: string }
export interface CorpusRows { books: BookRow[]; songs: PackSong[]; entries: EntryRecord[]; search: SearchRow[] }
export interface CorpusMeta {
  dataVersion: number; contentHash: string; keyId: string; packMode: string; importedAt: number;
  indexKey: string; normalization: Record<string, string>;
}
