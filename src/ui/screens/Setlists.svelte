<script lang="ts">
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { setlists } from '../../state/setlists.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';
  import Icon from '../components/Icon.svelte';
  let selected = $state<number | null>(null), name = $state(''), picking = $state(false), confirming = $state(false), importing = $state(false), text = $state(''), message = $state(''), error = $state(false);
  const list = $derived(setlists.rows.lists.find((item) => item.id === selected));
  const items = $derived(setlists.rows.items.filter((item) => item.setlistId === selected));
  const available = $derived(corpus.summaries.filter((entry) => !items.some((item) => item.bookId === entry.bookId && item.number === entry.number)));
  const label = (bookId: string, number: number) => `${bookId} ${number}`;
  const summary = (bookId: string, number: number) => corpus.summaries.find((entry) => entry.bookId === bookId && entry.number === number);
  const bookTitle = (id: string): string => corpus.books.find((item) => item.id === id)?.title ?? id;
  const digits = $derived(String(Math.max(1, ...items.map((item) => item.number))).length);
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
  {#if list}<header><button type="button" class="icon" aria-label={strings.settings_back} onclick={() => { selected = null; picking = false; confirming = false; message = ''; error = false; }}><Icon name="arrowBack" /></button><h2>{list.name}</h2></header>{/if}
  {#if setlists.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  {#if message}<p role={error ? "alert" : "status"}>{message}</p>{/if}
  <form onsubmit={(event) => { event.preventDefault(); if (selected === null) void create(); else void rename(); }}>
    <label class="unseen" for="setlist-name">{strings.setlists_name_label}</label><input id="setlist-name" type="text" maxlength="100" placeholder={strings.setlists_name_label} bind:value={name} />
    <button type="submit" class="cta" disabled={!name.trim() || setlists.busy || !setlists.ready}>{selected === null ? strings.setlists_create : strings.setlist_rename}</button>
  </form>
  {#if list}
    <div class="chips">
      <button type="button" class="chip" disabled={!items.length} onclick={() => { const first = items[0]; if (first) router.open(`/reader/${first.bookId}/${first.number}?setlist=${list.id}`); }}>{strings.setlist_play}</button>
      <button type="button" class="chip" onclick={share}>{strings.setlist_share}</button>
      <button type="button" class="chip" aria-expanded={picking} onclick={() => { picking = !picking; }}><Icon name="playlistAdd" />{strings.web_setlist_pick}</button>
      {#if !confirming}<button type="button" class="chip" onclick={() => { confirming = true; }}><Icon name="delete" />{strings.setlist_delete}</button>{/if}
    </div>
    {#if confirming}
      <div class="confirm panel">
        <p>{confirmLabel(list.name)}</p>
        <button type="button" class="chip" onclick={() => { confirming = false; }}>{strings.jump_cancel}</button>
        <button type="button" class="chip danger" disabled={setlists.busy} onclick={remove}>{strings.setlist_delete}</button>
      </div>
    {/if}
    {#if picking}
      <ul class="rows panel picker">{#each available as entry (`${entry.bookId}:${entry.number}`)}
        <li><span>{label(entry.bookId, entry.number)} · {display(entry.title)}</span><button type="button" class="icon" disabled={setlists.busy} aria-label={addLabel(entry.bookId, entry.number)} onclick={() => setlists.add(list.id, entry)}><Icon name="add" /></button></li>
      {/each}</ul>
    {/if}
    {#if !items.length}<p class="hint">{strings.web_setlist_empty}</p>{/if}
    {#if items.length}<ul class="rows panel entries" style:--digits={digits}>{#each items.map((item) => ({ item, entry: summary(item.bookId, item.number) })) as { item, entry }, index (`${item.bookId}:${item.number}`)}
      <li><div class="entry">
        {#if entry}<HymnRow bookId={item.bookId} number={item.number} title={display(entry.title)}><span class="sub">{bookTitle(item.bookId)}</span></HymnRow>
        {:else}<span class="missing">{missingLabel(item.bookId, item.number)}</span>{/if}
      </div><div class="actions">
        <button type="button" class="icon" disabled={setlists.busy || index === 0} aria-label={upLabel(item.bookId, item.number)} onclick={() => setlists.move(list.id, index, index - 1)}><Icon name="arrowUp" /></button>
        <button type="button" class="icon" disabled={setlists.busy || index === items.length - 1} aria-label={downLabel(item.bookId, item.number)} onclick={() => setlists.move(list.id, index, index + 1)}><Icon name="arrowDown" /></button>
        <button type="button" class="icon" disabled={setlists.busy} aria-label={removeLabel(item.bookId, item.number)} onclick={() => setlists.removeEntry(list.id, item)}><Icon name="close" /></button>
      </div></li>
    {/each}</ul>{/if}
  {:else}
    <div class="chips"><button type="button" class="chip" aria-expanded={importing} onclick={() => { importing = !importing; message = ''; }}>{strings.setlists_import}</button></div>
    {#if importing}
      <div class="import panel">
        <label for="setlist-text">{strings.setlist_import_hint}</label>
        <textarea id="setlist-text" bind:value={text}></textarea>
        <button type="button" class="cta" disabled={setlists.busy} onclick={async () => showImport(await setlists.importText(text))}>{strings.setlist_import_ok}</button>
        <label class="file">{strings.web_setlist_file}<input class="unseen" type="file" accept=".json,.txt,application/json,text/plain" onchange={async (event) => { const file = event.currentTarget.files?.item(0); if (file) await showImport(await setlists.importFile(file)); event.currentTarget.value = ''; }} /></label>
      </div>
    {/if}
    {#if setlists.ready && !setlists.rows.lists.length}<div class="empty panel"><h2>{strings.setlists_empty_title}</h2><p>{strings.web_setlists_empty}</p></div>{/if}
    {#if setlists.rows.lists.length}<ul class="rows panel">{#each setlists.rows.lists as item (item.id)}<li><button type="button" class="list" onclick={() => { selected = item.id; name = ''; message = ''; error = false; }}>{item.name}<Icon name="chevronRight" /></button></li>{/each}</ul>{/if}
  {/if}
</div>
<style>
  header { display: flex; align-items: center; gap: 4px; margin: 0 0 8px -8px; } header h2 { margin: 0; font-size: 1.375rem; overflow-wrap: anywhere; }
  form { display: flex; gap: 8px; margin: 0 0 12px; }
  input[type=text], textarea { flex: 1; min-width: 0; min-height: 44px; box-sizing: border-box; padding: 0 16px; border: 1px solid var(--kl-hairline); border-radius: var(--kl-radius-field); background: var(--kl-surface); color: var(--kl-on-surface); font: inherit; font-size: max(16px, 1rem); }
  textarea { display: block; width: 100%; min-height: 88px; margin: 8px 0; padding: 10px 14px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; min-width: 44px; min-height: 44px; padding: 0 16px; border: 1px solid var(--kl-pill-inactive-border); border-radius: var(--kl-radius-chip); background: var(--kl-pill-inactive-bg); color: var(--kl-pill-inactive-text); font: inherit; font-size: 0.9375rem; font-weight: 500; touch-action: manipulation; }
  .chip :global(svg) { width: 18px; height: 18px; margin-inline-start: -4px; }
  .chip[aria-expanded='true'] { border-color: transparent; background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  .danger { border-color: transparent; background: var(--kl-error); color: var(--kl-surface); }
  .cta { min-width: 44px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--kl-accent); color: var(--kl-on-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  .confirm, .import { margin-bottom: 12px; padding: 12px 14px; } .confirm p { margin: 0 0 10px; } .confirm .chip + .chip { margin-inline-start: 8px; }
  .file { display: flex; align-items: center; min-height: 44px; margin-top: 8px; color: var(--kl-accent); font-weight: 600; }
  .file:focus-within { outline: 2px solid var(--kl-accent-ring); }
  li { display: flex; align-items: center; } .entry, .picker li > span { flex: 1; min-width: 0; }
  .picker { margin-bottom: 12px; } .picker li > span, .missing { padding: 14px; color: var(--kl-on-surface-variant); }
  .entries li { flex-wrap: wrap; } .actions { display: flex; margin-inline-start: auto; }
  .sub { color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .hint { margin: 4px 4px 14px; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .icon { display: flex; flex: none; align-items: center; justify-content: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--kl-on-surface-variant); touch-action: manipulation; }
  .icon :global(svg) { width: 20px; height: 20px; }
  header .icon { color: var(--kl-on-surface); } header .icon :global(svg) { width: 24px; height: 24px; }
  .list { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 52px; padding: 0 12px 0 16px; border: 0; background: transparent; color: var(--kl-on-surface); font: inherit; text-align: start; touch-action: manipulation; }
  .list :global(svg) { flex: none; color: var(--kl-on-surface-variant); }
  .empty { padding: 24px 20px; text-align: center; } .empty h2 { margin: 0 0 6px; font-size: 1.1875rem; } .empty p { margin: 0; color: var(--kl-on-surface-variant); }
  button:disabled { opacity: .45; }
</style>
