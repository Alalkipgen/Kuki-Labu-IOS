// Test-only adapter and synthetic book: no real data, network, or production keys.
import { mount } from 'svelte';
import Library from '../../src/ui/screens/Library.svelte';
import { corpus } from '../../src/state/corpus.svelte.ts';
import type { HymnUpdateAdapter, HymnUpdateCheck } from '../../src/models/hymnUpdateAdapter.ts';

const state = { mode: new URLSearchParams(location.search).get('mode') ?? 'error', checks: 0, installs: 0,
  finish: () => {} };
const adapter: HymnUpdateAdapter = {
  async check() {
    state.checks++;
    if (state.mode === 'busy') await new Promise<void>((resolve) => { state.finish = resolve; });
    if (state.mode === 'success') return { kind: 'available', manifest: {} } as HymnUpdateCheck;
    if (state.mode === 'unavailable') return { kind: 'unavailable' };
    if (state.mode === 'upToDate') return { kind: 'upToDate' };
    if (state.mode === 'needsAppUpdate') return { kind: 'needsAppUpdate', manifest: {} } as HymnUpdateCheck;
    return { kind: 'error' };
  },
  async install() {
    state.installs++;
    corpus.load({ books: [{ id: 'synthetic-book', title: 'Synthetic book', edition: null,
      rightsStatus: 'permission', hymnCount: 1 }], records: [] });
    return { kind: 'imported' };
  },
};
Object.assign(window, { libraryTest: state });
corpus.load(null);
mount(Library, { target: document.getElementById('app')!, props: { hymnUpdates: adapter } });
