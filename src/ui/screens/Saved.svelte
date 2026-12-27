<script lang="ts">
  import { resolve } from '../../domain/entryRows.ts';
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { saved } from '../../state/saved.svelte.ts';
  import { backupReminder } from '../../state/backupReminder.svelte.ts';
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { packIcon } from '../../theme/iconPacks.ts';
  import HymnRow from '../components/HymnRow.svelte';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { pager } from '../components/pager.ts';
  import History from './History.svelte';
  import Setlists from './Setlists.svelte';

  // Favourites · Setlists · History as Android's underline tabs; tapping Setlists again inside a
  // setlist goes back to all setlists.
  type Tab = 'favourites' | 'setlists' | 'history';
  const tabs: Tab[] = ['favourites', 'setlists', 'history'];
  let tab = $state<Tab>('favourites'), setlistsTurn = $state(0);
  let selected = $state<number | null>(null), name = $state(''), adding = $state(false), taken = $state(false);
  // The name sheet: a new collection, or renaming the open one.
  let naming = $state<'new' | 'rename' | null>(null);
  const collection = $derived(saved.rows.collections.find((item) => item.id === selected) ?? null);
  const keys = $derived(selected === null ? saved.rows.favourites : saved.rows.items.filter((item) => item.collectionId === selected));
  const rows = $derived(resolve(keys, corpus.summaries.map((summary) => ({ key: summary, summary }))));
  const available = $derived(resolve(saved.rows.favourites.filter((item) => !saved.rows.items.some((row) => row.collectionId === selected && row.bookId === item.bookId && row.number === item.number)), corpus.summaries.map((summary) => ({ key: summary, summary }))));
  const digits = $derived(String(Math.max(1, ...rows.map((row) => row.key.number))).length);
  const tabLabel = (value: Tab) => value === 'favourites' ? strings.favourites_title : value === 'setlists' ? strings.setlists_title : strings.history_title;
  const bookTitle = (id: string): string => corpus.books.find((item) => item.id === id)?.title ?? id;
  const addLabel = () => formatString('chords_add_to', collection?.name ?? '');
  const missingLabel = (bookId: string, number: number) => formatString('reader_not_found', bookId, number);
  const removeLabel = () => formatString('collection_remove_entry', collection?.name ?? '');
  const undoLabel = () => {
    const undo = saved.undoValue;
    return undo?.kind === 'favourite' ? strings.favourites_removed : undo?.kind === 'item' ? formatString('collection_removed_entry', saved.rows.collections.find((item) => item.id === undo.item.collectionId)?.name ?? '') : undo?.kind === 'collection' ? formatString('collection_deleted', undo.collection.name) : '';
  };
  function pick(value: Tab): void {
    if (value === 'setlists' && tab === 'setlists') setlistsTurn++;
    tab = value;
  }
  function openName(kind: 'new' | 'rename'): void { name = kind === 'rename' ? collection?.name ?? '' : ''; taken = false; naming = kind; }
  async function create(): Promise<void> {
    const id = await saved.create(name);
    if (id != null) { selected = id; name = ''; taken = false; naming = null; } else if (id === null) taken = true;
  }
  async function rename(): Promise<void> {
    if (selected === null) return;
    const ok = await saved.rename(selected, name);
    if (ok) { name = ''; taken = false; naming = null; } else if (ok === false) taken = true;
  }
  async function removeCollection(): Promise<void> {
    if (selected === null) return;
    if (await saved.deleteCollection(selected)) { selected = null; adding = false; }
  }
</script>

<div class="saved">
  <h1>{strings.saved_title}</h1>
  {#if backupReminder.due}
    <section class="reminder panel" aria-label={strings.web_backup_reminder_title}>
      <h2>{strings.web_backup_reminder_title}</h2><p>{strings.web_backup_reminder_body}</p>
      <button type="button" class="chip" onclick={() => router.openTab('settings')}>{strings.settings_backup_save}</button>
    </section>
  {/if}
  <div class="tabs" role="tablist" aria-label={strings.saved_title}>
    {#each tabs as value (value)}
      <button type="button" role="tab" id="saved-{value}" aria-selected={tab === value} aria-controls="saved-panel" onclick={() => pick(value)}>{tabLabel(value)}</button>
    {/each}
  </div>
  <div id="saved-panel" role="tabpanel" aria-labelledby="saved-{tab}" {@attach pager(() => ({ index: tabs.indexOf(tab), count: tabs.length, onselect: (index) => pick(tabs[index] ?? tab) }))}>
  {#if tab === 'setlists'}
    {#key setlistsTurn}<Setlists />{/key}
  {:else if tab === 'history'}
    <History />
  {:else}
    {#if saved.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
    <div class="chips" role="group" aria-label={strings.collections_filter}>
      <button type="button" class="chip" aria-pressed={selected === null} onclick={() => { selected = null; adding = false; }}>{strings.collections_all}</button>
      {#each saved.rows.collections as item (item.id)}
        <button type="button" class="chip" aria-pressed={selected === item.id} onclick={() => { selected = item.id; adding = false; }}>{item.name}</button>
      {/each}
      <button type="button" class="chip" disabled={saved.busy || !saved.ready} onclick={() => openName('new')}><Icon name="add" />{strings.collections_new}</button>
    </div>
    {#if collection}
      <div class="chips">
        <button type="button" class="chip" aria-expanded={adding} disabled={saved.busy} onclick={() => { adding = !adding; }}><Icon name="playlistAdd" />{strings.reader_add_to_collection}</button>
        <button type="button" class="chip" disabled={saved.busy} onclick={() => openName('rename')}><Icon name="edit" />{strings.collection_rename}</button>
        <button type="button" class="chip" disabled={saved.busy} onclick={removeCollection}><Icon name="delete" />{strings.collection_delete}</button>
      </div>
      {#if adding && !available.length}<p class="hint">{strings.favourites_hint}</p>
      {:else if adding}
        <ul class="rows panel picker">
          {#each available as row (`${row.key.bookId}:${row.key.number}`)}
            <li><span>{row.summary ? display(row.summary.title) : missingLabel(row.key.bookId, row.key.number)}</span><button type="button" class="icon" aria-label={addLabel()} disabled={saved.busy} onclick={() => saved.addTo(collection.id, row.key)}><Icon name="add" /></button></li>
          {/each}
        </ul>
      {/if}
    {:else if saved.ready && !saved.rows.collections.length}<p class="hint">{strings.collections_hint}</p>{/if}
    {#if saved.ready && !rows.length}
      {#if collection}<p class="hint">{strings.web_collection_empty}</p>
      {:else}
        <div class="empty panel">
          <span class="heart" aria-hidden="true"><Icon name={packIcon(look.overrides.iconPack, 'favourite')} /></span>
          <h2>{strings.favourites_empty_title}</h2><p>{strings.favourites_hint}</p>
          <button type="button" class="cta" onclick={() => router.openTab('library')}>{strings.browse_library}</button>
        </div>
      {/if}
    {:else if rows.length}
      <ul class="rows panel" style:--digits={digits}>
        {#each rows as row (`${row.key.bookId}:${row.key.number}`)}
          <li>
            {#if row.summary}<HymnRow bookId={row.key.bookId} number={row.key.number} title={display(row.summary.title)}><span class="sub">{bookTitle(row.key.bookId)}</span></HymnRow>
            {:else}<span class="missing">{missingLabel(row.key.bookId, row.key.number)}</span>{/if}
            {#if collection}<button type="button" class="icon" aria-label={removeLabel()} disabled={saved.busy} onclick={() => saved.removeFrom(collection.id, row.key)}><Icon name="remove" /></button>
            {:else}<button type="button" class="icon heart-on" aria-label={strings.reader_fav_remove} disabled={saved.busy} onclick={() => saved.toggle(row.key)}><Icon name={packIcon(look.overrides.iconPack, 'favourite', true)} /></button>{/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if saved.undoValue}
      <div class="undo glass" role="status"><span>{undoLabel()}</span><button type="button" disabled={saved.busy} onclick={() => saved.undo()}>{strings.undo}</button></div>
    {/if}
  {/if}
  </div>
</div>

{#if naming}
  <Sheet title={naming === 'new' ? strings.collections_new : strings.collection_rename} closeLabel={strings.settings_close} onclose={() => { naming = null; taken = false; }}>
    <form class="name" onsubmit={(event) => { event.preventDefault(); void (naming === 'new' ? create() : rename()); }}>
      <label for="collection-name">{strings.setlists_name_label}</label>
      <input id="collection-name" type="text" maxlength="100" bind:value={name} />
      {#if taken}<p role="alert">{strings.collection_name_taken}</p>{/if}
      <button type="submit" class="cta" disabled={!name.trim() || saved.busy || !saved.ready}>{naming === 'new' ? strings.setlists_create : strings.setlist_rename}</button>
    </form>
  </Sheet>
{/if}

<style>
  .saved { height: 100%; box-sizing: border-box; overflow-y: auto; padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 14px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 14px); }
  h1 { margin: 0 0 8px 4px; font-size: 1.75rem; }
  .reminder { margin-bottom: 12px; padding: 14px 16px; } .reminder h2 { margin: 0; font-size: 1.0625rem; } .reminder p { margin: 6px 0 10px; }
  /* Android's SavedTabs: equal tabs on a faint divider, the chosen one in the accent over a 3px bar. */
  .tabs { display: flex; margin-bottom: 12px; box-shadow: inset 0 -1px var(--kl-hairline); }
  [role='tab'] { flex: 1; min-width: max-content; min-height: 50px; padding: 0 4px; border: 0; background: transparent; color: var(--kl-on-surface-variant); font: inherit; font-weight: 500; white-space: nowrap; touch-action: manipulation; }
  [role='tab'][aria-selected='true'] { color: var(--kl-accent); background: linear-gradient(var(--kl-accent), var(--kl-accent)) 50% 100% / min(100%, 7.5em) 3px no-repeat; }
  .chips { display: flex; gap: 8px; margin: 0 -14px 10px; padding: 2px 14px; overflow-x: auto; scrollbar-width: none; }
  .chip { display: inline-flex; flex: none; align-items: center; gap: 6px; min-width: 44px; min-height: 44px; padding: 0 16px; border: 1px solid var(--kl-pill-inactive-border); border-radius: var(--kl-radius-chip); background: var(--kl-pill-inactive-bg); color: var(--kl-pill-inactive-text); font: inherit; font-size: 0.9375rem; font-weight: 500; touch-action: manipulation; }
  .chip :global(svg) { width: 18px; height: 18px; margin-inline-start: -4px; }
  .chip[aria-pressed='true'], .chip[aria-expanded='true'] { border-color: transparent; background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  .hint { margin: 4px 4px 14px; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .rows li { display: flex; align-items: center; }
  .rows li > :global(a), .rows li > span { flex: 1; min-width: 0; }
  .sub { color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .missing, .picker li > span { padding: 14px; color: var(--kl-on-surface-variant); }
  .picker { margin-bottom: 14px; }
  .icon { display: flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; margin-inline-end: 4px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--kl-on-surface-variant); touch-action: manipulation; }
  .heart-on { color: var(--kl-heart); }
  button:disabled { opacity: 0.45; }
  /* Android's EmptyStateCard: a soft round icon, the title, a line and the accent pill. */
  .empty { display: flex; flex-direction: column; align-items: center; padding: 28px 20px 24px; text-align: center; }
  .empty .heart { display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 50%; background: var(--kl-accent-soft); color: var(--kl-accent); }
  .empty .heart :global(svg) { width: 30px; height: 30px; }
  .empty h2 { margin: 16px 0 6px; font-size: 1.1875rem; } .empty p { margin: 0 0 18px; color: var(--kl-on-surface-variant); }
  .cta { min-width: 44px; min-height: 48px; padding: 0 24px; border: 0; border-radius: 999px; background: var(--kl-accent); color: var(--kl-on-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  .undo { position: sticky; bottom: var(--kl-dock-room, 0px); z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; padding: 4px 6px 4px 16px; border-radius: 999px; }
  .undo button { min-width: 44px; min-height: 44px; padding: 0 14px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-weight: 600; }
  .name { display: flex; flex-direction: column; gap: 10px; padding-top: 12px; }
  .name label { color: var(--kl-on-surface-variant); font-size: 0.8125rem; font-weight: 600; }
  .name input { min-height: 48px; box-sizing: border-box; padding: 0 16px; border: 1px solid var(--kl-hairline); border-radius: var(--kl-radius-field); background: var(--kl-surface); color: var(--kl-on-surface); font: inherit; font-size: max(16px, 1rem); }
  .name p { margin: 0; color: var(--kl-error); }
</style>
