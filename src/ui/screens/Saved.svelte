<script lang="ts">
  import { resolve } from '../../domain/entryRows.ts';
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { saved } from '../../state/saved.svelte.ts';
  import { backupReminder } from '../../state/backupReminder.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';
  import History from './History.svelte';
  import Setlists from './Setlists.svelte';

  let showHistory = $state(false), showSetlists = $state(false);
  let selected = $state<number | null>(null), name = $state(''), adding = $state(false), taken = $state(false);
  const collection = $derived(saved.rows.collections.find((item) => item.id === selected) ?? null);
  const keys = $derived(selected === null ? saved.rows.favourites : saved.rows.items.filter((item) => item.collectionId === selected));
  const rows = $derived(resolve(keys, corpus.summaries.map((summary) => ({ key: summary, summary }))));
  const available = $derived(resolve(saved.rows.favourites.filter((item) => !saved.rows.items.some((row) => row.collectionId === selected && row.bookId === item.bookId && row.number === item.number)), corpus.summaries.map((summary) => ({ key: summary, summary }))));
  const addLabel = () => formatString('chords_add_to', collection?.name ?? '');
  const missingLabel = (bookId: string, number: number) => formatString('reader_not_found', bookId, number);
  const removeLabel = () => formatString('collection_remove_entry', collection?.name ?? '');
  const undoLabel = () => {
    const undo = saved.undoValue;
    return undo?.kind === 'favourite' ? strings.favourites_removed : undo?.kind === 'item' ? formatString('collection_removed_entry', saved.rows.collections.find((item) => item.id === undo.item.collectionId)?.name ?? '') : undo?.kind === 'collection' ? formatString('collection_deleted', undo.collection.name) : '';
  };
  async function create(): Promise<void> {
    const id = await saved.create(name);
    if (id != null) { selected = id; name = ''; taken = false; }
  }
  async function rename(): Promise<void> {
    if (selected === null) return;
    const ok = await saved.rename(selected, name);
    if (ok) { name = ''; taken = false; } else if (ok === false) taken = true;
  }
  async function removeCollection(): Promise<void> {
    if (selected === null) return;
    if (await saved.deleteCollection(selected)) { selected = null; adding = false; }
  }
</script>

{#if showSetlists}
  <Setlists onback={() => { showSetlists = false; }} />
{:else if showHistory}
  <History onback={() => { showHistory = false; }} />
{:else}
<div class="saved">
  <h1>{strings.saved_title}</h1>
  {#if backupReminder.due}
    <section class="reminder" aria-label={strings.web_backup_reminder_title}>
      <h2>{strings.web_backup_reminder_title}</h2><p>{strings.web_backup_reminder_body}</p>
      <button type="button" onclick={() => router.openTab('settings')}>{strings.settings_backup_save}</button>
    </section>
  {/if}
  {#if saved.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  <h2>{strings.favourites_title}</h2>
  <p>{strings.collections_hint}</p>
  <div class="collections" aria-label={strings.collections_filter}>
    <button type="button" aria-pressed={selected === null} onclick={() => { selected = null; adding = false; }}>{strings.collections_all}</button>
    {#each saved.rows.collections as item (item.id)}
      <button type="button" aria-pressed={selected === item.id} onclick={() => { selected = item.id; adding = false; }}>{item.name}</button>
    {/each}
  </div>
  <form onsubmit={(event) => { event.preventDefault(); void create(); }}>
    <label for="collection-name">{strings.setlists_name_label}</label>
    <input id="collection-name" type="text" maxlength="100" bind:value={name} />
    <button type="submit" disabled={!name.trim() || saved.busy || !saved.ready}>{strings.collections_new}</button>
    {#if collection}<button type="button" disabled={!name.trim() || saved.busy} onclick={rename}>{strings.collection_rename}</button>{/if}
  </form>
  {#if taken}<p role="alert">{strings.collection_name_taken}</p>{/if}
  {#if collection}
    <div class="collection-actions">
      <button type="button" disabled={saved.busy} onclick={() => { adding = !adding; }}>{strings.reader_add_to_collection}</button>
      <button type="button" disabled={saved.busy} onclick={removeCollection}>{strings.collection_delete}</button>
    </div>
    {#if adding}
      <ul>
        {#each available as row (`${row.key.bookId}:${row.key.number}`)}
          <li><span>{row.summary ? display(row.summary.title) : missingLabel(row.key.bookId, row.key.number)}</span><button type="button" disabled={saved.busy} onclick={() => saved.addTo(collection.id, row.key)}>{addLabel()}</button></li>
        {/each}
      </ul>
    {/if}
  {/if}
  {#if saved.undoValue}
    <div class="undo" role="status"><span>{undoLabel()}</span><button type="button" disabled={saved.busy} onclick={() => saved.undo()}>{strings.undo}</button></div>
  {/if}
  {#if !rows.length}<p>{collection ? strings.web_collection_empty : strings.favourites_empty_title}</p>{/if}
  <ul>
    {#each rows as row (`${row.key.bookId}:${row.key.number}`)}
      <li>
        {#if row.summary}<HymnRow bookId={row.key.bookId} number={row.key.number} title={display(row.summary.title)}><span>{row.key.bookId}</span></HymnRow>
        {:else}<span>{missingLabel(row.key.bookId, row.key.number)}</span>{/if}
        {#if collection}<button type="button" aria-label={removeLabel()} disabled={saved.busy} onclick={() => saved.removeFrom(collection.id, row.key)}>−</button>
        {:else}<button type="button" aria-label={strings.reader_fav_remove} disabled={saved.busy} onclick={() => saved.toggle(row.key)}>♥</button>{/if}
      </li>
    {/each}
  </ul>
  <button type="button" onclick={() => { showSetlists = true; }}>{strings.setlists_title}</button>
  <button type="button" onclick={() => { showHistory = true; }}>{strings.history_title}</button>
</div>
{/if}

<style>
  .saved { height: 100%; box-sizing: border-box; overflow-y: auto; padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 16px); }
  h1 { margin: 0 0 20px; font-size: 28px; } h2 { font-size: 18px; }
  .collections, .collection-actions, form, .undo, li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .reminder { padding: 12px; border: 1px solid var(--kl-card-border); border-radius: var(--kl-radius-badge); background: var(--kl-card-bg); }
  .collections button[aria-pressed='true'] { background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  form { margin: 12px 0; } input { min-height: 44px; min-width: 0; max-width: 100%; box-sizing: border-box; font: inherit; font-size: 16px; }
  button { min-height: 44px; min-width: 44px; border: 0; border-radius: var(--kl-radius-badge); color: var(--kl-accent); background: transparent; font: inherit; touch-action: manipulation; }
  button:disabled { opacity: .45; } ul { list-style: none; padding: 0; } li { border-bottom: 1px solid var(--kl-card-border); flex-wrap: nowrap; } li :global(a), li > span { flex: 1; min-width: 0; }
  .undo { position: sticky; bottom: var(--kl-dock-room, 0px); z-index: 2; background: var(--kl-card-bg); padding: 4px 8px; }
</style>
