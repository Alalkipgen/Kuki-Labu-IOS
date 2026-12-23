<script lang="ts">
  // library (docs/DESIGN.md §5): the book bar over that book's hymns, by number or A–Z. Each book and
  // order keeps its own place (Android D-41).
  import { tick } from 'svelte';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { app } from '../../state/app.svelte.ts';
  import { bookRows, hymnOfDay } from '../../state/library.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import BookBar from '../components/BookBar.svelte';
  import HymnRow from '../components/HymnRow.svelte';
  import NumberPad from '../components/NumberPad.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { router } from '../../state/router.svelte.ts';

  // Opt-in, as on Android (D-40); its setting comes with the style customizer (Phase 5).
  let { showHymnOfDay = false }: { showHymnOfDay?: boolean } = $props();

  let picked = $state<string | null>(null);
  let alpha = $state(false);
  let list = $state<HTMLDivElement>();
  let pad = $state(false);
  const places = new Map<string, number>();

  const bookId = $derived(picked ?? corpus.books[0]?.id ?? '');
  const rows = $derived(bookRows(corpus.summaries, bookId, alpha));
  const daily = $derived(showHymnOfDay ? hymnOfDay(corpus.summaries, new Date()) : null);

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
</script>

<div class="library">
  <header>
    <h1>{strings.app_name}</h1>
    {#if corpus.books.length}
      <BookBar books={corpus.books} selected={bookId} onselect={(id) => show(id, alpha)} />
    {/if}
  </header>
  <div class="list" bind:this={list}>
    {#if corpus.status !== 'loading' && !corpus.books.length}
      <p class="empty">{strings.library_no_books}</p>
    {:else if corpus.books.length}
      {#if daily}
        <section class="daily">
          <h2>{strings.library_hymn_of_day}</h2>
          <HymnRow {...daily} />
        </section>
      {/if}
      <div class="heading">
        <h2>{strings.library_all_hymns} <span class="count">{rows.length}</span></h2>
        <button type="button" aria-label={strings.library_sort_by_number} aria-pressed={!alpha} onclick={() => show(bookId, false)}>{strings.library_sort_number}</button>
        <button type="button" aria-label={strings.library_sort_by_title} aria-pressed={alpha} onclick={() => show(bookId, true)}>{strings.library_sort_alpha}</button>
      </div>
      {#if rows.length}
        <ul>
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
  h1 {
    margin: 0 0 8px;
    font-size: 28px;
  }
  .list {
    flex: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 6px calc(env(safe-area-inset-right) + 14px) 88px calc(env(safe-area-inset-left) + 14px);
  }
  h2 {
    margin: 0;
    font-size: 16px;
  }
  .heading {
    display: flex;
    gap: 4px;
    align-items: center;
    margin-bottom: 4px;
  }
  .heading h2 {
    flex: 1;
  }
  .count {
    color: var(--kl-on-surface-variant);
    font-weight: 400;
  }
  .heading button {
    min-width: 48px;
    min-height: 40px;
    border: 1px solid var(--kl-pill-inactive-border);
    border-radius: 999px;
    background: var(--kl-pill-inactive-bg);
    color: var(--kl-pill-inactive-text);
    font: inherit;
    font-size: 14px;
    touch-action: manipulation;
  }
  .heading button[aria-pressed='true'] {
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
  }
  ul,
  .daily {
    margin: 0 0 10px;
    padding: 4px 0;
    border: var(--kl-card-border-width) solid var(--kl-card-border);
    border-radius: var(--kl-radius-card);
    background: var(--kl-card-bg);
    list-style: none;
  }
  .daily h2 {
    padding: 4px 12px;
    color: var(--kl-accent);
  }
  .jump {
    position: absolute;
    right: calc(env(safe-area-inset-right) + 16px);
    bottom: 16px;
    width: 56px;
    height: 56px;
    border: 0;
    border-radius: 999px;
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
    font: inherit;
    font-size: 24px;
    font-weight: 600;
    touch-action: manipulation;
  }
  .empty {
    text-align: center;
    color: var(--kl-on-surface-variant);
  }
</style>
