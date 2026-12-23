// The installed hymns (docs/ARCHITECTURE.md §5): main.ts loads them once from data/.
import type { SearchRecord } from '../domain/searchService.ts';
import type { BookInfo, HymnSummary } from '../models/hymn.ts';
import { libraryBooks } from './library.ts';

class CorpusState {
  status = $state<'loading' | 'ready' | 'failed'>('loading');
  books = $state.raw<BookInfo[]>([]);
  dataVersion = $state<number | null>(null);
  records = $state.raw<SearchRecord[]>([]);
  variants = $state.raw<Record<string, string>>({});
  summaries = $derived<HymnSummary[]>(this.records.map((record) => record.index.summary));

  load(corpus: { books: BookInfo[]; records: SearchRecord[]; meta?: { normalization: Record<string, string>; dataVersion?: number } } | null): void {
    this.dataVersion = corpus?.meta?.dataVersion ?? null;
    this.books = corpus ? libraryBooks(corpus.books) : [];
    this.records = corpus?.records ?? [];
    this.variants = corpus?.meta?.normalization ?? {};
    this.status = 'ready';
  }

  fail(): void {
    this.status = 'failed';
  }
}

export const corpus = new CorpusState();
