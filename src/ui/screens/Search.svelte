<script lang="ts">
  // search (docs/DESIGN.md §6): a glass search field, the book filter as the book bar, and before
  // typing the recent searches and the hymns recently opened in that filter (Android's four).
  import { of as groupsOf, visible, type SearchGroup } from '../../domain/searchGroups.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { historyState } from '../../state/history.svelte.ts';
  import { look } from '../../state/look.svelte.ts';
  import { toRow } from '../../state/library.ts';
  import { recentSearches } from '../../state/recentSearches.svelte.ts';
  import { expandScope, expandedIn, searchView, snippetParts, type ShownGroups } from '../../state/search.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { packIcon } from '../../theme/iconPacks.ts';
  import BookBar from '../components/BookBar.svelte';
  import HymnRow from '../components/HymnRow.svelte';
  import Icon from '../components/Icon.svelte';
  import { pager } from '../components/pager.ts';

  let query = $state('');
  let book = $state('');
  // "Show all" opens a group for one query in one filter; a new query or filter starts collapsed.
  let shown = $state<ShownGroups>({ scope: '', groups: [] });
  const labels: Record<SearchGroup, string> = {
    NUMBER: strings.search_group_number, TITLES: strings.search_group_titles,
    LYRICS: strings.search_group_lyrics, WRITER: strings.search_group_writer,
    NO_SPACE: strings.search_group_no_space,
  };
  const scope = $derived(expandScope(query, book));
  const expanded = $derived(expandedIn(shown, scope));
  const view = $derived(searchView(corpus.records, corpus.books, corpus.variants, query, book || null));
  const groups = $derived(groupsOf(view.hits));
  const filters = $derived([{ id: '', title: strings.search_book_all }, ...corpus.books]);
  const filterIndex = $derived(Math.max(0, filters.findIndex((item) => item.id === book)));
  const bookTitle = (id: string): string => corpus.books.find((item) => item.id === id)?.title ?? id;
  const opened = $derived(historyState.rows.filter((row) => !book || row.bookId === book).slice(0, 4)
    .flatMap((row) => corpus.summaries.filter((item) => item.bookId === row.bookId && item.number === row.number).map(toRow)));
  const digits = (numbers: number[]): number => String(Math.max(0, ...numbers)).length;
  function useQuery(value: string): void { query = value; }
  function remember(): void { recentSearches.remember(query); }
  function removeLabel(item: string): string { return formatString('search_recent_remove', item); }
  function noNumber(number: number): string { return formatString('search_no_number', number); }
  function noMatches(value: string): string { return formatString('search_no_matches_title', value); }
  function didYouMean(value: string): string { return formatString('search_did_you_mean', value); }
  function showAll(count: number): string { return formatString('search_show_all', count); }
</script>

<div class="search">
  <header>
    <h1>{strings.search_title}</h1>
    <form class="field" onsubmit={(event) => { event.preventDefault(); remember(); }} role="search">
      <Icon name={packIcon(look.overrides.iconPack, 'search')} />
      <input type="search" inputmode="search" autocapitalize="off" autocorrect="off" spellcheck="false"
        aria-label={strings.search_title} placeholder={strings.search_hint} bind:value={query} />
      {#if query}<button type="button" class="clear" aria-label={strings.search_clear_query} onclick={() => useQuery('')}><Icon name="close" /></button>{/if}
    </form>
    {#if corpus.books.length > 1}
      <div class="books"><BookBar label={strings.search_book_filter} books={filters} selected={book} onselect={(id) => (book = id)} /></div>
    {/if}
  </header>
  <div class="content" {@attach pager(() => ({ index: filterIndex, count: corpus.books.length > 1 ? filters.length : 0, onselect: (index) => { book = filters[index]?.id ?? book; } }))}>
    {#if recentSearches.failed}<p role="status">{strings.web_recent_save_failed}</p>{/if}
    {#if !query.trim()}
      {#if recentSearches.items.length}
        <div class="section"><h2>{strings.search_recent_title}</h2><button type="button" class="action" onclick={() => recentSearches.clear()}>{strings.search_recent_clear}</button></div>
        <ul class="chips">{#each recentSearches.items as item (item)}<li class="chip">
          <button type="button" class="use" onclick={() => useQuery(item)}>{item}</button>
          <button type="button" class="remove" aria-label={removeLabel(item)} onclick={() => recentSearches.remove(item)}><Icon name="close" /></button>
        </li>{/each}</ul>
      {/if}
      {#if opened.length}
        <div class="section"><h2>{strings.search_recent_opened}</h2></div>
        <ul class="rows panel" style:--digits={digits(opened.map((row) => row.number))}>{#each opened as row (`${row.bookId}/${row.number}`)}
          <li><HymnRow {...row}><span class="sub">{bookTitle(row.bookId)}</span></HymnRow></li>
        {/each}</ul>
      {/if}
      {#if !recentSearches.items.length && !opened.length}<p class="hint">{strings.search_start_hint}</p>{/if}
    {:else if !view.hits.length}
      {#if view.number !== null}<p class="hint">{noNumber(view.number)}</p>
      {:else if query.trim().length < 3}<p class="hint">{strings.search_keep_typing}</p>
      {:else}
        <p class="hint">{noMatches(query)}</p><p class="hint">{strings.search_no_matches_hint}</p>
        {#if view.suggestion}<button type="button" class="action" onclick={() => useQuery(view.suggestion ?? '')}>{didYouMean(view.suggestion)}</button>{/if}
      {/if}
    {/if}
    <div data-search-results data-query={query}>
      {#each groups as [group, hits] (group)}
        <section>
          <div class="section"><h2>{labels[group]} <span>{hits.length}</span></h2></div>
          {#if group === 'NO_SPACE' && groups.length === 1}<p class="hint">{strings.search_no_space_note}</p>{/if}
          <ul class="rows panel" style:--digits={digits(hits.map((hit) => hit.summary.number))}>{#each visible(hits, expanded.includes(group)) as hit (`${hit.summary.bookId}/${hit.summary.number}`)}
            <li data-entry={`${hit.summary.bookId}/${hit.summary.number}`}>
              <HymnRow {...toRow(hit.summary)} onopen={remember}>
                <span class="sub">{bookTitle(hit.summary.bookId)}</span>
                {#if hit.matchedLine && hit.matchedLine !== hit.summary.title && (group === 'LYRICS' || group === 'NO_SPACE')}<span class="sub">{#each snippetParts(hit.matchedLine, hit.matchedSpans) as part}{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>{/if}
              </HymnRow>
            </li>
          {/each}</ul>
          {#if hits.length > 25 && !expanded.includes(group)}<button type="button" class="action more" onclick={() => (shown = { scope, groups: [...expanded, group] })}>{showAll(hits.length)}</button>{/if}
        </section>
      {/each}
    </div>
  </div>
</div>

<style>
  .search { display: flex; flex-direction: column; height: 100%; }
  header { padding: env(safe-area-inset-top) calc(env(safe-area-inset-right) + 14px) 4px calc(env(safe-area-inset-left) + 14px); }
  h1 { margin: 0; padding: 10px 6px 12px; font-size: 1.75rem; font-weight: 600; line-height: 2.25rem; }
  /* The glass search field: magnifier, input, clear. */
  .field { display: flex; align-items: center; gap: 8px; min-height: 56px; box-sizing: border-box; padding: 0 6px 0 18px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-field); background: var(--kl-glass); box-shadow: var(--kl-shadow); color: var(--kl-on-surface-variant); -webkit-backdrop-filter: var(--kl-blur); backdrop-filter: var(--kl-blur); }
  .field:focus-within { border-color: var(--kl-accent-ring); }
  .field :global(svg) { flex: none; width: 22px; height: 22px; }
  input { flex: 1; min-width: 0; min-height: 48px; padding: 0; border: 0; outline: 0; background: transparent; color: var(--kl-on-surface); font: inherit; font-size: max(16px, 1rem); -webkit-appearance: none; appearance: none; }
  input::placeholder { color: var(--kl-on-surface-variant); opacity: 1; }
  input::-webkit-search-cancel-button { display: none; }
  button { min-height: 44px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .clear { display: flex; flex: none; align-items: center; justify-content: center; width: 44px; padding: 0; color: var(--kl-on-surface-variant); }
  .books { margin-top: 12px; }
  .content { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 2px calc(env(safe-area-inset-right) + 14px) calc(var(--kl-dock-room) + 26px) calc(env(safe-area-inset-left) + 14px); }
  .hint { margin: 16px 6px; color: var(--kl-on-surface-variant); }
  .section { display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 14px 0 4px 6px; }
  h2 { margin: 0; font-size: 1rem; font-weight: 600; }
  h2 span { margin-left: 3px; color: var(--kl-on-surface-variant); font-weight: 400; }
  .action { padding: 0 6px; font-weight: 600; }
  .more { display: block; margin: 6px auto 0; }
  section { margin-bottom: 4px; }
  /* Recent searches as chips, each with its own remove button. */
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .chip { display: flex; align-items: center; min-width: 0; max-width: 100%; border: var(--kl-card-border-width) solid var(--kl-pill-inactive-border); border-radius: var(--kl-radius-chip); background: var(--kl-pill-inactive-bg); }
  .chip button { color: var(--kl-pill-inactive-text); }
  .use { min-width: 0; overflow: hidden; padding: 0 2px 0 14px; white-space: nowrap; text-overflow: ellipsis; }
  .remove { display: flex; flex: none; align-items: center; justify-content: center; width: 44px; padding: 0; }
  .remove :global(svg) { width: 18px; height: 18px; }
  .sub { display: -webkit-box; overflow: hidden; color: var(--kl-on-surface-variant); font-size: 0.875rem; line-height: 1.25rem; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  mark { border-radius: 4px; background: var(--kl-accent-soft); color: var(--kl-accent); font-weight: 600; }
</style>
