<script lang="ts">
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { setlists } from '../../state/setlists.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';
  let { onback }: { onback: () => void } = $props();
  let selected = $state<number | null>(null), name = $state(''), picking = $state(false), confirming = $state(false), importing = $state(false), text = $state(''), message = $state(''), error = $state(false);
  const list = $derived(setlists.rows.lists.find((item) => item.id === selected));
  const items = $derived(setlists.rows.items.filter((item) => item.setlistId === selected));
  const available = $derived(corpus.summaries.filter((entry) => !items.some((item) => item.bookId === entry.bookId && item.number === entry.number)));
  const label = (bookId: string, number: number) => `${bookId} ${number}`;
  const summary = (bookId: string, number: number) => corpus.summaries.find((entry) => entry.bookId === bookId && entry.number === number);
  const confirmLabel = (name: string) => formatString('setlist_delete_confirm', name);
  const missingLabel = (bookId: string, number: number) => formatString('reader_not_found', bookId, number);
  const addLabel = (bookId: string, number: number) => formatString('web_setlist_add', label(bookId, number));
  const upLabel = (bookId: string, number: number) => formatString('web_setlist_move_up', label(bookId, number));
  const downLabel = (bookId: string, number: number) => formatString('web_setlist_move_down', label(bookId, number));
  const removeLabel = (bookId: string, number: number) => formatString('web_setlist_remove', label(bookId, number));
  const imported = (name: string, count: string, unknown: number) => unknown ? formatString('setlist_import_result_unknown', name, count, unknown) : formatString('setlist_import_result', name, count);
  async function showImport(result: Awaited<ReturnType<typeof setlists.importText>>): Promise<void> {
    error = result.kind !== 'ok';
    if (result.kind === 'ok') {
      const unknown = result.keys.filter((key) => !summary(key.bookId, key.number)).length;
      const count = formatPlural('setlist_import_added', result.keys.length);
      message = imported(result.name, count, unknown);
      text = '';
    } else message = result.kind === 'tooLarge' ? strings.web_setlist_too_large : result.kind === 'failed' ? strings.web_saved_failed : strings.setlist_import_failed;
  }
  async function share(): Promise<void> { if (selected !== null && !await setlists.share(selected)) { error = true; message = strings.web_setlist_share_failed; } }
  async function create(): Promise<void> { const id = await setlists.create(name); if (id != null) { selected = id; name = ''; message = ''; error = false; } }
  async function rename(): Promise<void> { if (selected !== null) { await setlists.rename(selected, name); name = ''; } }
  async function remove(): Promise<void> { if (selected !== null) { await setlists.remove(selected); if (!setlists.failed) { selected = null; confirming = false; } } }
</script>
<div class="setlists">
  <header><button type="button" onclick={() => { if (selected === null) onback(); else { selected = null; picking = false; confirming = false; message = ''; error = false; } }}>{strings.settings_back}</button><h1>{list?.name ?? strings.setlists_title}</h1></header>
  {#if setlists.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  {#if message}<p role={error ? "alert" : "status"}>{message}</p>{/if}
  <form onsubmit={(event) => { event.preventDefault(); if (selected === null) void create(); else void rename(); }}>
    <label for="setlist-name">{strings.setlists_name_label}</label><input id="setlist-name" type="text" maxlength="100" bind:value={name} />
    <button type="submit" disabled={!name.trim() || setlists.busy || !setlists.ready}>{selected === null ? strings.setlists_create : strings.setlist_rename}</button>
  </form>
  {#if list}
    <button type="button" onclick={share}>{strings.setlist_share}</button>
    <button type="button" disabled={!items.length} onclick={() => { const first = items[0]; if (first) router.open(`/reader/${first.bookId}/${first.number}?setlist=${list.id}`); }}>{strings.setlist_play}</button>
    <button type="button" onclick={() => { picking = !picking; }}>{strings.web_setlist_pick}</button>
    {#if confirming}
      <p>{confirmLabel(list.name)}</p>
      <button type="button" disabled={setlists.busy} onclick={remove}>{strings.setlist_delete}</button>
      <button type="button" onclick={() => { confirming = false; }}>{strings.jump_cancel}</button>
    {:else}<button type="button" onclick={() => { confirming = true; }}>{strings.setlist_delete}</button>{/if}
    {#if picking}
      <ul class="picker">{#each available as entry (`${entry.bookId}:${entry.number}`)}
        <li><span>{label(entry.bookId, entry.number)} · {display(entry.title)}</span><button type="button" disabled={setlists.busy} aria-label={addLabel(entry.bookId, entry.number)} onclick={() => setlists.add(list.id, entry)}>{strings.web_setlist_add_short}</button></li>
      {/each}</ul>
    {/if}
    {#if !items.length}<p>{strings.web_setlist_empty}</p>{/if}
    <ul class="entries">{#each items as item, index (`${item.bookId}:${item.number}`)}
      {@const entry = summary(item.bookId, item.number)}
      <li><div class="entry">
        {#if entry}<HymnRow bookId={item.bookId} number={item.number} title={display(entry.title)}><span>{item.bookId}</span></HymnRow>
        {:else}<span>{missingLabel(item.bookId, item.number)}</span>{/if}
      </div><div class="actions">
        <button type="button" disabled={setlists.busy || index === 0} aria-label={upLabel(item.bookId, item.number)} onclick={() => setlists.move(list.id, index, index - 1)}>↑</button>
        <button type="button" disabled={setlists.busy || index === items.length - 1} aria-label={downLabel(item.bookId, item.number)} onclick={() => setlists.move(list.id, index, index + 1)}>↓</button>
        <button type="button" disabled={setlists.busy} aria-label={removeLabel(item.bookId, item.number)} onclick={() => setlists.removeEntry(list.id, item)}>−</button>
      </div></li>
    {/each}</ul>
  {:else}
    <button type="button" onclick={() => { importing = !importing; message = ''; }}>{strings.setlists_import}</button>
    {#if importing}
      <label for="setlist-text">{strings.setlist_import_hint}</label>
      <textarea id="setlist-text" bind:value={text}></textarea>
      <button type="button" disabled={setlists.busy} onclick={async () => showImport(await setlists.importText(text))}>{strings.setlist_import_ok}</button>
      <label for="setlist-file">{strings.web_setlist_file}</label>
      <input id="setlist-file" type="file" accept=".json,.txt,application/json,text/plain" onchange={async (event) => { const file = event.currentTarget.files?.item(0); if (file) await showImport(await setlists.importFile(file)); event.currentTarget.value = ''; }} />
    {/if}
    {#if setlists.ready && !setlists.rows.lists.length}<h2>{strings.setlists_empty_title}</h2><p>{strings.web_setlists_empty}</p>{/if}
    <ul>{#each setlists.rows.lists as item (item.id)}<li><button type="button" onclick={() => { selected = item.id; name = ''; message = ''; error = false; }}>{item.name}</button></li>{/each}</ul>
  {/if}
</div>
<style>
  .setlists { height: 100%; box-sizing: border-box; overflow-y: auto; padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 16px); }
  header, form, li, .actions { display: flex; align-items: center; gap: 8px; } header h1 { margin: 0; font-size: 28px; overflow-wrap: anywhere; }
  textarea { display: block; box-sizing: border-box; width: 100%; min-height: 88px; font: inherit; font-size: 16px; }
  form { flex-wrap: wrap; margin: 12px 0; } input { min-height: 44px; min-width: 0; max-width: 100%; box-sizing: border-box; font: inherit; font-size: 16px; }
  button { min-height: 44px; min-width: 44px; border: 0; border-radius: var(--kl-radius-badge); color: var(--kl-accent); background: transparent; font: inherit; touch-action: manipulation; } button:disabled { opacity: .45; }
  ul { list-style: none; padding: 0; } li { border-bottom: 1px solid var(--kl-card-border); } .entry, .picker li > span { flex: 1; min-width: 0; } .entries li { flex-wrap: wrap; } .actions { gap: 0; }
</style>
