// The installed hymns (docs/ARCHITECTURE.md §5): main.ts loads them once from data/.
import type { SearchRecord } from '../domain/searchService.ts';
import type { BookInfo, HymnSummary } from '../models/hymn.ts';
import { libraryBooks } from './library.ts';

class CorpusState {
  status = $state<'loading' | 'ready' | 'failed'>('loading');
  books = $state.raw<BookInfo[]>([]);
  records = $state.raw<SearchRecord[]>([]);
  summaries = $derived<HymnSummary[]>(this.records.map((record) => record.index.summary));

  load(corpus: { books: BookInfo[]; records: SearchRecord[] } | null): void {
    this.books = corpus ? libraryBooks(corpus.books) : [];
    this.records = corpus?.records ?? [];
    this.status = 'ready';
  }

  fail(): void {
    this.status = 'failed';
  }
}

export const corpus = new CorpusState();
