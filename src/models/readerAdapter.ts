// The composition root supplies reader dependencies without crossing the UI/data boundary.
import type { AutoScrollSettings } from './autoScroll.ts';
import type { EntryKey, HymnEntry } from './hymn.ts';
import type { ReaderBackground, ReaderCanvas } from './readerBackground.ts';
import type { ReaderTypography } from './readingTypography.ts';

export interface ReaderAdapter {
  readEntry: (key: EntryKey) => Promise<HymnEntry | null>;
  readFullChorus: () => Promise<boolean>;
  readSolfaSetting: () => Promise<boolean>;
  readChords: (key: EntryKey) => Promise<{ show: boolean; sheet: string | null }>;
  saveShowChords: (value: boolean) => Promise<void>;
  saveChords: (key: EntryKey, sheet: string | null) => Promise<void>;
  shareChords: (text: string, name: string) => Promise<boolean>;
  readChordFile: (file: File) => Promise<string | null>;
  readCardChoice: () => Promise<{ style: string | null; aspect: string | null }>;
  saveCardChoice: (style: string, aspect: string) => Promise<void>;
  canShareImage: (file: File) => boolean;
  shareImage: (file: File) => Promise<boolean>;
  readTypography: () => Promise<ReaderTypography>;
  readBackground: () => Promise<ReaderBackground | null>;
  readLayout: () => Promise<string>;
  onBackground: (value: ReaderCanvas | null) => void;
  startKeepAwake: () => () => void;
  loadAutoScroll: (key: string) => Promise<AutoScrollSettings>;
  saveAutoDuration: (key: string, value: number | null) => Promise<void>;
  // The ⋮ sheet's Share text and Copy: 'unsupported' where the browser has no share sheet.
  shareText: (text: string) => Promise<'shared' | 'cancelled' | 'unsupported'>;
  copyText: (text: string) => Promise<boolean>;
}
