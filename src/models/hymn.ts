// Hymn models: the Android domain model is the source of truth (W-4).
export interface EntryKey { bookId: string; number: number }
export type EntryKeyTuple = [bookId: string, number: number];

export interface HymnText {
  id: string;
  workTitle: string;
  tune: string | null;
  meter: string | null;
  scripture: string | null;
  topics: string[];
  writer: string | null;
  composer: string | null;
  title: string;
  firstLine: string;
  verses: string[][];
  chorus: string[] | null;
  chorusAfterEachVerse: boolean;
  solfa: string | null;
  source: string;
  proofread: number;
  status: string;
  key: string | null;
  chords: string[][] | null;
  chorusChords: string[] | null;
}
export interface HymnEntry extends EntryKey { text: HymnText }
export interface BookInfo { id: string; title: string; edition: string | null; rightsStatus: string; hymnCount: number }
export interface HymnSummary extends EntryKey { id: string; title: string; firstLine: string }
export interface HistoryItem { key: EntryKey; viewedAt: number }
export interface EntryRow { key: EntryKey; summary: HymnSummary | null }
