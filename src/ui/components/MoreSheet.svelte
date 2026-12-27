<script lang="ts">
  // Android's ⋮ sheet (ReaderSheets.kt MoreSheet): the hymn as a number tile, title and book, then the
  // actions as rows. Each row closes the sheet first; Share text runs straight from the tap so iOS keeps
  // the user activation its share sheet needs. No long-press tip: the web reader has no verse long-press.
  import { strings } from '../../strings.gen.ts';
  import type { SymbolName } from '../../theme/icons.ts';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  interface Props {
    number: number; title: string; bookTitle: string | null; chords: boolean;
    onsetlist: () => void; oncollection: () => void; oncard: () => void; onshare: () => void; oncopy: () => void;
    onsharechords: () => void; onimport: (input: HTMLInputElement) => void; onclose: () => void;
  }
  let { number, title, bookTitle, chords, onsetlist, oncollection, oncard, onshare, oncopy, onsharechords, onimport, onclose }: Props = $props();

  type Row = { icon: SymbolName; label: string; description: string; run: () => void };
  const rows = $derived<Row[]>([
    { icon: 'playlistAdd', label: strings.reader_add_to_setlist, description: strings.reader_add_to_setlist, run: onsetlist },
    { icon: 'collectionsBookmark', label: strings.reader_add_to_collection, description: strings.reader_add_to_collection, run: oncollection },
    { icon: 'image', label: strings.reader_lyric_card, description: strings.reader_lyric_card, run: oncard },
    { icon: 'share', label: strings.reader_share_text, description: strings.reader_share, run: onshare },
    { icon: 'contentCopy', label: strings.reader_copy_short, description: strings.reader_copy, run: oncopy },
    ...(chords ? [{ icon: 'piano' as const, label: strings.reader_share_chords_short, description: strings.reader_share_chords, run: onsharechords }] : []),
  ]);
</script>

<Sheet title={strings.reader_more_options} closeLabel={strings.jump_close} {onclose}>
  <div class="hymn">
    <span class={['tile', { long: number >= 100 }]} aria-hidden="true">{number}</span>
    <div class="names"><p class="title">{title}</p>{#if bookTitle}<p class="book">{bookTitle}</p>{/if}</div>
  </div>
  <div class="rows">
    {#each rows as row (row.icon)}
      <button type="button" class="row" aria-label={row.description} onclick={row.run}>
        <span class="glyph"><Icon name={row.icon} /></span><span class="label">{row.label}</span><Icon name="chevronRight" />
      </button>
    {/each}
    <!-- Any file, as on Android: a .cho picker filter greys files out on iOS. -->
    <label class="row pick">
      <span class="glyph"><Icon name="downloadFilled" /></span><span class="label">{strings.reader_import_chords_short}</span><Icon name="chevronRight" />
      <input type="file" aria-label={strings.reader_import_chords} onchange={(event) => onimport(event.currentTarget)} />
    </label>
  </div>
</Sheet>

<style>
  .hymn { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--kl-hairline); }
  /* Android's tile fades from 85 % accent to full accent: the sheet shows through at the top. */
  .tile { position: relative; isolation: isolate; flex: none; display: flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 16px; background: var(--kl-accent); color: var(--kl-on-accent); font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .tile::before { content: ''; position: absolute; z-index: -1; inset: 0; border-radius: inherit; background: linear-gradient(var(--kl-sheet-bg), transparent); opacity: .15; }
  .tile.long { font-size: 1.375rem; }
  .names { min-width: 0; flex: 1; }
  .names p { margin: 0; }
  .title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font-size: 1.125rem; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .book { overflow: hidden; color: var(--kl-on-surface-variant); font-size: 0.875rem; text-overflow: ellipsis; white-space: nowrap; }
  .rows { display: flex; flex-direction: column; padding-top: 10px; }
  .row { position: relative; display: flex; align-items: center; gap: 14px; width: 100%; min-height: 56px; padding: 4px 2px; border: 0; border-radius: 14px; background: transparent; color: var(--kl-on-surface); font: inherit; text-align: start; cursor: pointer; touch-action: manipulation; }
  .row + .row::before { content: ''; position: absolute; top: 0; right: 0; left: 56px; height: 1px; background: var(--kl-hairline); }
  .glyph { position: relative; isolation: isolate; flex: none; display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 13px; color: var(--kl-accent); }
  .glyph::before { content: ''; position: absolute; z-index: -1; inset: 0; border-radius: inherit; background: var(--kl-accent); opacity: .13; }
  .glyph :global(svg) { width: 22px; height: 22px; }
  .label { flex: 1; min-width: 0; font-size: 1rem; font-weight: 600; }
  .row > :global(svg) { flex: none; width: 22px; height: 22px; color: var(--kl-on-surface-variant); }
  .pick input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
  .pick:focus-within, .row:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: -2px; }
</style>
