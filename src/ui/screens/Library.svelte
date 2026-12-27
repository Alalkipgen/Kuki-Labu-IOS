<script lang="ts">
  // library (docs/DESIGN.md §5): the book bar over that book's hymns, by number or A–Z. Each book and
  // order keeps its own place (Android D-41). Continue reopens the last hymn read, in any book.
  import { tick } from 'svelte';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { app } from '../../state/app.svelte.ts';
  import { historyState } from '../../state/history.svelte.ts';
  import { bookRows, hymnOfDay, toRow } from '../../state/library.ts';
  import { downloadLibraryHymns, type LibraryDownloadResult } from '../../state/libraryDownload.ts';
  import type { HymnUpdateAdapter } from '../../models/hymnUpdateAdapter.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import BookBar from '../components/BookBar.svelte';
  import HymnRow from '../components/HymnRow.svelte';
  import Icon from '../components/Icon.svelte';
  import NumberPad from '../components/NumberPad.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { pager } from '../components/pager.ts';
  import { router } from '../../state/router.svelte.ts';

  // Opt-in, as on Android (D-40); its setting comes with the style customizer (Phase 5).
  let { showHymnOfDay = false, showContinueCard = false, hymnUpdates }: { showHymnOfDay?: boolean; showContinueCard?: boolean; hymnUpdates: HymnUpdateAdapter } = $props();

  let downloadPhase = $state<LibraryDownloadResult | 'idle' | 'busy'>('idle');
  async function download(): Promise<void> {
    if (downloadPhase === 'busy') return;
    downloadPhase = 'busy';
    downloadPhase = await downloadLibraryHymns(hymnUpdates);
  }

  let picked = $state<string | null>(null);
  let alpha = $state(false);
  let list = $state<HTMLDivElement>();
  let pad = $state(false);
  const places = new Map<string, number>();

  const bookId = $derived(picked ?? corpus.books[0]?.id ?? '');
  const bookIndex = $derived(Math.max(0, corpus.books.findIndex((book) => book.id === bookId)));
  const rows = $derived(bookRows(corpus.summaries, bookId, alpha));
  const digits = $derived(String(rows.reduce((most, row) => Math.max(most, row.number), 0)).length);
  const daily = $derived(showHymnOfDay ? hymnOfDay(corpus.summaries, new Date()) : null);
  const resume = $derived.by(() => {
    const last = historyState.rows[0];
    const found = last && corpus.summaries.find((item) => item.bookId === last.bookId && item.number === last.number);
    return found ? toRow(found) : null;
  });
  // The book is named only when the last hymn is in another book (Android).
  function resumeText(row: { bookId: string; number: number }): string {
    const other = row.bookId === bookId ? undefined : corpus.books.find((book) => book.id === row.bookId);
    return other ? formatString('library_continue_book', other.title, row.number) : formatString('library_continue', row.number);
  }

  async function show(nextBook: string, nextAlpha: boolean): Promise<void> {
    places.set(`${bookId}:${alpha}`, list?.scrollTop ?? 0);
    picked = nextBook;
    alpha = nextAlpha;
    await tick();
    if (list) list.scrollTop = places.get(`${nextBook}:${nextAlpha}`) ?? 0;
  }

  app.openBook = (id) => { void show(id, false); router.openTab('library'); };

  function open(book: string, number: number): void {
    pad = false;
    router.open(`/reader/${book}/${number}`);
  }

  function reopen(event: MouseEvent): void {
    event.preventDefault();
    if (resume) open(resume.bookId, resume.number);
  }
</script>

<div class="library">
  <h1 class="unseen">{strings.app_name}</h1>
  {#if corpus.books.length}
    <header>
      <BookBar books={corpus.books} selected={bookId} onselect={(id) => show(id, alpha)} />
    </header>
  {/if}
  <div class={['list', { updating: app.updateReady }]} bind:this={list} {@attach pager(() => ({ index: bookIndex, count: corpus.books.length, onselect: (index) => { const book = corpus.books[index]; if (book) void show(book.id, alpha); } }))}>
    {#if corpus.status !== 'loading' && !corpus.books.length}
      <div class="empty-download panel">
        <span class="badge" aria-hidden="true"><Icon name="libraryMusic" /></span>
        <h2>{strings.library_no_books}</h2>
        {#if downloadPhase === 'busy'}<p role="status">{strings.web_library_downloading}</p>
        {:else if downloadPhase === 'unavailable'}<p role="status">{strings.web_hymn_unavailable}</p>
        {:else if downloadPhase === 'upToDate'}<p role="status">{strings.hymns_up_to_date}</p>
        {:else if downloadPhase === 'needsAppUpdate'}<p role="status">{strings.hymns_needs_app}</p>
        {:else if downloadPhase === 'imported'}<p role="status">{strings.hymns_done}</p>
        {:else if downloadPhase === 'error'}<p role="alert">{strings.web_library_download_failed}</p>{/if}
        <button type="button" class="download" disabled={downloadPhase === 'busy' || downloadPhase === 'unavailable'} onclick={download}>
          {downloadPhase === 'error' ? strings.web_library_retry : strings.web_library_download}
        </button>
      </div>
    {:else if corpus.books.length}
      {#if daily}
        <section class="daily panel">
          <h2>{strings.library_hymn_of_day}</h2>
          <HymnRow {...daily} />
        </section>
      {/if}
      {#if showContinueCard && resume}
        <a class="continue glass" href={`/reader/${resume.bookId}/${resume.number}`} onclick={reopen}>
          <span class="mark"><Icon name="history" /></span>
          <span class="resume"><span class="label">{resumeText(resume)}</span><span class="title">{resume.title}</span></span>
          <span class="go"><Icon name="arrowForward" /></span>
        </a>
      {/if}
      <div class="heading">
        <h2>{strings.library_all_hymns} <span class="count">{rows.length}</span></h2>
        <div class="sort">
          <button type="button" aria-label={strings.library_sort_by_number} aria-pressed={!alpha} onclick={() => show(bookId, false)}>{strings.library_sort_number}</button>
          <button type="button" aria-label={strings.library_sort_by_title} aria-pressed={alpha} onclick={() => show(bookId, true)}>{strings.library_sort_alpha}</button>
        </div>
      </div>
      {#if rows.length}
        <ul class="rows panel" style:--digits={digits}>
          {#each rows as row (row.number)}
            <li><HymnRow {...row} /></li>
          {/each}
        </ul>
      {:else}
        <p class="empty">{strings.library_empty}</p>
      {/if}
    {/if}
  </div>
  {#if corpus.books.length}
    <button type="button" class="jump" aria-label={strings.jump_number_cd} onclick={() => (pad = true)}><span aria-hidden="true">#</span></button>
  {/if}
  {#if pad}
    <Sheet title={strings.jump_number_title} closeLabel={strings.jump_close} onclose={() => (pad = false)}>
      <NumberPad initialBook={bookId} onopen={open} />
    </Sheet>
  {/if}
</div>

<style>
  .library {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    padding: calc(env(safe-area-inset-top) + 8px) calc(env(safe-area-inset-right) + 14px) 6px
      calc(env(safe-area-inset-left) + 14px);
  }
  .list {
    flex: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 6px calc(env(safe-area-inset-right) + 14px) calc(var(--kl-dock-room) + 84px + var(--room, 0px))
      calc(env(safe-area-inset-left) + 14px);
  }
  h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
  }
  /* Continue: the history mark, "Continue · #12" over the title, and a round go button. */
  .continue {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 64px;
    margin-bottom: 6px;
    padding: 10px 12px;
    border-radius: min(var(--kl-radius-hero), 26px);
    color: var(--kl-on-surface);
    text-decoration: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .mark,
  .go {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: var(--kl-radius-circle);
  }
  .mark {
    background: var(--kl-accent-soft);
    color: var(--kl-accent);
  }
  .go {
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
  }
  .resume {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .label {
    overflow: hidden;
    color: var(--kl-accent);
    font-size: 0.8125rem;
    font-weight: 500;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .title {
    display: -webkit-box;
    overflow: hidden;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.375rem;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  /* "All hymns 517" and the joined 1–9 | A–Z toggle. */
  .heading {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 8px 0 10px 4px;
  }
  .heading h2 {
    flex: 1;
    min-width: 0;
  }
  .count {
    margin-left: 3px;
    color: var(--kl-on-surface-variant);
    font-weight: 400;
  }
  .sort {
    display: flex;
    flex: none;
    padding: 2px;
    border: var(--kl-card-border-width) solid var(--kl-pill-inactive-border);
    border-radius: var(--kl-radius-track);
    background: var(--kl-pill-inactive-bg);
  }
  .sort button {
    min-width: 52px;
    min-height: 44px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--kl-radius-segment);
    background: transparent;
    color: var(--kl-pill-inactive-text);
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 500;
    touch-action: manipulation;
  }
  .sort button[aria-pressed='true'] {
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
    font-weight: 600;
  }
  .daily {
    margin: 0 0 10px;
    padding: 4px 0;
  }
  .daily h2 {
    padding: 4px 14px;
    color: var(--kl-accent);
  }
  /* The # button floats over the list, above the tab dock. */
  .jump {
    position: absolute;
    right: calc(env(safe-area-inset-right) + 20px);
    bottom: calc(var(--kl-dock-room) + 12px);
    width: 56px;
    height: 56px;
    border: 0;
    border-radius: var(--kl-radius-fab);
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
    font: inherit;
    font-size: 1.5rem;
    font-weight: 600;
    touch-action: manipulation;
  }
  .updating { --room: 70px; } /* the lifted Update ready prompt (58) + 12, so the last row clears it */
  /* Android's EmptyStateCard (ScreenParts.kt), as the Saved empty card (W-132): a .panel with a
     soft badge, title, status line and primary pill, clear of the status bar (W-144). */
  .empty-download { display: flex; flex-direction: column; align-items: center; margin-top: calc(env(safe-area-inset-top) + 16px); padding: 26px 22px; text-align: center; }
  .badge { display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 50%; background: var(--kl-accent-soft); color: var(--kl-accent); }
  .badge :global(svg) { width: 30px; height: 30px; }
  .empty-download h2 { max-width: 13em; margin: 14px 0 0; font-size: 1.1875rem; line-height: 1.3; }
  .empty-download p { margin: 6px 0 0; color: var(--kl-on-surface-variant); font-size: 0.9375rem; }
  .empty-download [role='alert'] { color: var(--kl-error); }
  .download {
    margin-top: 18px;
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: var(--kl-radius-chip);
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
    font: inherit;
    font-weight: 600;
    touch-action: manipulation;
  }
  /* An inactive pill, not a faded one: the label keeps 4.5:1 while the status line explains (W-144). */
  .download:disabled { background: var(--kl-pill-inactive-bg); box-shadow: inset 0 0 0 1px var(--kl-pill-inactive-border); color: var(--kl-pill-inactive-text); }
  .empty {
    text-align: center;
    color: var(--kl-on-surface-variant);
  }
</style>
