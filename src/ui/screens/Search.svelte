<script lang="ts">
  import { of as groupsOf, visible, type SearchGroup } from '../../domain/searchGroups.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { recentSearches } from '../../state/recentSearches.svelte.ts';
  import { searchView, snippetParts } from '../../state/search.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';

  let query = $state('');
  let book = $state('');
  let expanded = $state<SearchGroup[]>([]);
  const labels: Record<SearchGroup, string> = {
    NUMBER: strings.search_group_number, TITLES: strings.search_group_titles,
    LYRICS: strings.search_group_lyrics, WRITER: strings.search_group_writer,
    NO_SPACE: strings.search_group_no_space,
  };
  const view = $derived(searchView(corpus.records, corpus.books, corpus.variants, query, book || null));
  const groups = $derived(groupsOf(view.hits));
  function useQuery(value: string): void { query = value; expanded = []; }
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
    <form onsubmit={(event) => { event.preventDefault(); remember(); }} role="search">
      <input type="search" inputmode="search" autocapitalize="off" autocorrect="off" spellcheck="false"
        aria-label={strings.search_title} placeholder={strings.search_hint} bind:value={query} />
      {#if query}<button type="button" aria-label={strings.search_clear_query} onclick={() => useQuery('')}>×</button>{/if}
    </form>
    {#if corpus.books.length > 1}
      <label><span>{strings.search_book_filter}</span>
        <select aria-label={strings.search_book_filter} bind:value={book}>
          <option value="">{strings.search_book_all}</option>
          {#each corpus.books as item (item.id)}<option value={item.id}>{item.title}</option>{/each}
        </select>
      </label>
    {/if}
  </header>
  <div class="content">
    {#if recentSearches.failed}<p role="status">{strings.web_recent_save_failed}</p>{/if}
    {#if !query.trim()}
      <p>{strings.search_start_hint}</p>
      {#if recentSearches.items.length}
        <div class="group-heading"><h2>{strings.search_recent_title}</h2><button type="button" onclick={() => recentSearches.clear()}>{strings.search_recent_clear}</button></div>
        <ul>{#each recentSearches.items as item (item)}<li class="recent">
          <button type="button" onclick={() => useQuery(item)}>{item}</button>
          <button type="button" aria-label={removeLabel(item)} onclick={() => recentSearches.remove(item)}>×</button>
        </li>{/each}</ul>
      {/if}
    {:else if !view.hits.length}
      {#if view.number !== null}<p>{noNumber(view.number)}</p>
      {:else if query.trim().length < 3}<p>{strings.search_keep_typing}</p>
      {:else}
        <p>{noMatches(query)}</p><p>{strings.search_no_matches_hint}</p>
        {#if view.suggestion}<button type="button" onclick={() => useQuery(view.suggestion ?? '')}>{didYouMean(view.suggestion)}</button>{/if}
      {/if}
    {/if}
    <div data-search-results data-query={query}>
      {#each groups as [group, hits] (group)}
        <section>
          <div class="group-heading"><h2>{labels[group]} <span>{hits.length}</span></h2></div>
          {#if group === 'NO_SPACE' && groups.length === 1}<p>{strings.search_no_space_note}</p>{/if}
          <ul>{#each visible(hits, expanded.includes(group)) as hit (`${hit.summary.bookId}/${hit.summary.number}`)}
            <li data-entry={`${hit.summary.bookId}/${hit.summary.number}`}>
              <HymnRow {...hit.summary} onopen={remember}>
                {#if hit.matchedLine}<span class="snippet">{#each snippetParts(hit.matchedLine, hit.matchedSpans) as part}{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</span>{/if}
              </HymnRow>
            </li>
          {/each}</ul>
          {#if hits.length > 25 && !expanded.includes(group)}<button type="button" onclick={() => (expanded = [...expanded, group])}>{showAll(hits.length)}</button>{/if}
        </section>
      {/each}
    </div>
  </div>
</div>

<style>
  .search { display: flex; flex-direction: column; height: 100%; }
  header { padding: calc(env(safe-area-inset-top) + 8px) calc(env(safe-area-inset-right) + 14px) 6px calc(env(safe-area-inset-left) + 14px); }
  h1 { margin: 0 0 8px; font-size: 28px; }
  form { display: flex; align-items: center; border: 1px solid var(--kl-pill-inactive-border); border-radius: var(--kl-radius-card); background: var(--kl-card-bg); }
  input { flex: 1; min-width: 0; min-height: 48px; padding: 8px 12px; border: 0; background: transparent; color: var(--kl-on-surface); font: inherit; font-size: 16px; }
  button, select { min-height: 40px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; touch-action: manipulation; }
  label { display: flex; align-items: center; gap: 8px; margin-top: 4px; color: var(--kl-on-surface-variant); font-size: 14px; }
  select { color: var(--kl-on-surface); }
  .content { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 6px calc(env(safe-area-inset-right) + 14px) 88px calc(env(safe-area-inset-left) + 14px); }
  p { color: var(--kl-on-surface-variant); }
  h2 { margin: 0; font-size: 16px; }
  h2 span { color: var(--kl-on-surface-variant); font-weight: 400; }
  section { margin-bottom: 12px; }
  .group-heading { display: flex; align-items: center; justify-content: space-between; }
  ul { margin: 4px 0; padding: 0; list-style: none; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--kl-card-bg); }
  .recent { display: flex; justify-content: space-between; padding: 0 12px; }
  .recent button:first-child { flex: 1; text-align: left; }
  .snippet { display: block; color: var(--kl-on-surface-variant); font-size: 14px; }
  mark { background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
</style>
