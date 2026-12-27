<script lang="ts">
  // Android's ⋮ › Add to setlist and Add to collection sheets (ReaderShareSheets.kt). Setlists: each with
  // its size and ⊕, or ✓ Added (not tappable) when the hymn is in it; a tap adds and closes. Collections:
  // checkboxes that add or remove at once with the sheet left open. Both end with "+ New …", which opens
  // a name field and Create in place (at once when there are none yet).
  import type { EntryKey } from '../../models/hymn.ts';
  import { saved } from '../../state/saved.svelte.ts';
  import { setlists } from '../../state/setlists.svelte.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  interface Props { kind: 'setlist' | 'collection'; entry: EntryKey; onnotice: (text: string, alert?: boolean) => void; onclose: () => void }
  let { kind, entry, onnotice, onclose }: Props = $props();
  const id = $props.id();

  const same = (row: EntryKey) => row.bookId === entry.bookId && row.number === entry.number;
  const lists = $derived((kind === 'setlist'
    ? setlists.rows.lists.map((list) => ({ id: list.id, name: list.name, rows: setlists.rows.items.filter((row) => row.setlistId === list.id) }))
    : saved.rows.collections.map((list) => ({ id: list.id, name: list.name, rows: saved.rows.items.filter((row) => row.collectionId === list.id) })))
    .map((list) => ({ ...list, count: list.rows.length, member: list.rows.some(same) })));
  const ready = $derived(kind === 'setlist' ? setlists.ready : saved.ready);
  const busy = $derived(kind === 'setlist' ? setlists.busy || !ready : saved.busy || !ready);
  // The name field opens on "+ New", or by itself once the lists have loaded and there are none.
  let asked = $state(false);
  const naming = $derived(asked || (ready && lists.length === 0));
  let name = $state('');
  const taken = $derived(kind === 'collection' && saved.rows.collections.some((row) => row.name.trim().toLowerCase() === name.trim().toLowerCase()));

  const countLabel = (count: number) => formatPlural('setlist_hymn_count', count, count);
  const added = (title: string) => formatString('reader_added_to_setlist', title);

  // The sheet closes first; the result comes back as the reader's notice.
  // Props follow the reader, which drops this sheet on close: read them before closing.
  async function add(list: { id: number; name: string }): Promise<void> {
    const notice = onnotice, key = { ...entry }; onclose();
    await setlists.add(list.id, key);
    notice(setlists.failed ? strings.web_saved_failed : added(list.name), setlists.failed);
  }
  async function create(): Promise<void> {
    const title = name.trim();
    if (!title || taken || busy) return;
    const notice = onnotice, key = { ...entry }, toSetlist = kind === 'setlist'; onclose();
    const made = toSetlist ? await setlists.create(title) : await saved.create(title);
    if (made != null) await (toSetlist ? setlists.add(made, key) : saved.addTo(made, key));
    const failed = made == null || (toSetlist ? setlists.failed : saved.failed);
    notice(failed ? strings.web_saved_failed : added(title), failed);
  }
  function toggle(list: { id: number }, on: boolean): void {
    void (on ? saved.addTo(list.id, entry) : saved.removeFrom(list.id, entry));
  }
</script>

<Sheet title={kind === 'setlist' ? strings.reader_add_to_setlist : strings.reader_add_to_collection} closeLabel={strings.jump_close} {onclose}>
  {#if lists.length === 0}
    {#if ready}<p class="hint">{kind === 'setlist' ? strings.setlists_empty_title : strings.collections_hint}</p>{/if}
  {:else}
    <ul class="lists">
      {#each lists as list (list.id)}
        <li>
          {#if kind === 'collection'}
            <label class="row"><input type="checkbox" checked={list.member} disabled={busy} onchange={(event) => toggle(list, event.currentTarget.checked)} /><span class="names"><span class="name">{list.name}</span><span class="count">{countLabel(list.count)}</span></span></label>
          {:else if list.member}
            <div class="row"><span class="glyph"><Icon name="queueMusic" /></span><span class="names"><span class="name">{list.name}</span><span class="count">{countLabel(list.count)}</span></span><span class="added"><Icon name="checkCircleFilled" />{strings.reader_in_setlist}</span></div>
          {:else}
            <button type="button" class="row" disabled={busy} onclick={() => add(list)}><span class="glyph"><Icon name="queueMusic" /></span><span class="names"><span class="name">{list.name}</span><span class="count">{countLabel(list.count)}</span></span><span class="plus"><Icon name="addCircle" /></span></button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if naming}
    <form class="naming" onsubmit={(event) => { event.preventDefault(); void create(); }}>
      <label for={id}>{strings.setlists_name_label}</label>
      <input {id} type="text" maxlength="100" autocapitalize="words" enterkeyhint="done" bind:value={name} aria-invalid={taken} />
      {#if taken}<p role="alert">{strings.collection_name_taken}</p>{/if}
      <button type="submit" class="cta" disabled={!name.trim() || taken || busy}>{strings.setlists_create}</button>
    </form>
  {:else}
    <button type="button" class="new" onclick={() => { asked = true; }}><Icon name="add" />{kind === 'setlist' ? strings.setlists_new : strings.collections_new}</button>
  {/if}
</Sheet>

<style>
  .hint { margin: 14px 2px 12px; color: var(--kl-on-surface-variant); }
  .lists { max-height: 320px; margin: 8px 0 14px; padding: 0; overflow-y: auto; list-style: none; }
  .lists li + li { border-top: 1px solid var(--kl-hairline); }
  .row { display: flex; align-items: center; gap: 14px; box-sizing: border-box; width: 100%; min-height: 56px; padding: 6px 0; border: 0; border-radius: 16px; background: transparent; color: var(--kl-on-surface); font: inherit; text-align: start; touch-action: manipulation; }
  button.row, label.row { cursor: pointer; }
  .row:disabled { cursor: default; }
  .row input { flex: none; width: 22px; height: 22px; margin: 0 4px; accent-color: var(--kl-accent); }
  .glyph { position: relative; isolation: isolate; flex: none; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 14px; color: var(--kl-accent); }
  .glyph::before { content: ''; position: absolute; z-index: -1; inset: 0; border-radius: inherit; background: var(--kl-accent); opacity: .12; }
  .glyph :global(svg) { width: 24px; height: 24px; }
  .names { display: flex; flex: 1; flex-direction: column; min-width: 0; }
  .name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font-size: 1rem; font-weight: 600; overflow-wrap: anywhere; }
  .count { color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .added { display: flex; flex: none; align-items: center; gap: 6px; color: var(--kl-accent); font-weight: 600; }
  .added :global(svg) { width: 24px; height: 24px; }
  .plus { display: flex; flex: none; color: var(--kl-on-surface-variant); }
  .plus :global(svg) { width: 28px; height: 28px; }
  .naming { display: flex; flex-direction: column; gap: 10px; padding-top: 12px; }
  .naming label { color: var(--kl-on-surface-variant); font-size: 0.8125rem; font-weight: 600; }
  .naming input { min-height: 48px; box-sizing: border-box; padding: 0 16px; border: 1px solid var(--kl-hairline); border-radius: var(--kl-radius-field); background: var(--kl-surface); color: var(--kl-on-surface); font: inherit; font-size: max(16px, 1rem); }
  .naming input[aria-invalid="true"] { border-color: var(--kl-error); }
  .naming p { margin: 0; color: var(--kl-error); }
  .cta, .new { min-height: 48px; padding: 0 24px; border-radius: 999px; font: inherit; font-weight: 600; touch-action: manipulation; }
  .cta { border: 0; background: var(--kl-accent); color: var(--kl-on-accent); }
  .cta:disabled { opacity: .4; }
  .new { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; margin-top: 4px; border: 1px solid var(--kl-hairline); background: transparent; color: var(--kl-accent); }
  .new :global(svg) { width: 20px; height: 20px; }
</style>
