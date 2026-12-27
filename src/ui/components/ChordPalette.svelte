<script lang="ts">
  // Chord sheet for one word: Major or Minor, the key, its chords, endings, bass and recent; OK saves (W-118).
  import { untrack } from 'svelte';
  import { display, endings, inKey, numerals, scale } from '../../domain/chordPalette.ts';
  import { CHORD_KEYS, draftChord } from '../../state/chords.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import Sheet from './Sheet.svelte';

  let { word, current, songKey, recent, onapply, onclose }: {
    word: string; current: string | null; songKey: string | null; recent: string[];
    onapply: (chord: string | null, key: string | null) => void; onclose: () => void;
  } = $props();
  let minor = $state(untrack(() => songKey?.endsWith('m') ?? null));
  let draftKey = $state(untrack(() => songKey));
  let base = $state(untrack(() => current));
  let ending = $state<string | null>(null);
  let bass = $state<string | null>(null);
  let none = $state(false);
  let bassOpen = $state(false);
  const chord = $derived(draftChord({ none, base, ending, bass, key: draftKey }));
  function clear(): void { base = null; ending = null; bass = null; none = false; bassOpen = false; }
  function mode(value: boolean): void {
    if (value === minor) return;
    minor = value;
    if (draftKey?.endsWith('m') !== value) { draftKey = null; clear(); }
  }
  function pickKey(value: string): void { if (value !== draftKey) { draftKey = value; clear(); } }
  function pick(value: string): void { clear(); base = value; }
  const title = () => formatString('chords_for_word', word);
  const addTo = (value: string) => formatString('chords_add_to', display(value));
  const keyName = (key: string) => formatString(key.endsWith('m') ? 'chords_key_minor' : 'chords_key_major', display(key.replace(/m$/, '')));
</script>

<Sheet title={title()} closeLabel={strings.jump_cancel} {onclose}>
  <p class="preview" aria-hidden="true"><b class={{ empty: !chord }}>{chord ? display(chord) : '+'}</b><span>{word}</span></p>
  <div class="row two">
    <button type="button" aria-pressed={minor === false} onclick={() => mode(false)}>{strings.chords_major}</button>
    <button type="button" aria-pressed={minor === true} onclick={() => mode(true)}>{strings.chords_minor}</button>
  </div>
  {#if minor === null}
    <p class="hint">{strings.chords_pick_mode}</p>
  {:else}
    <h3>{strings.chords_key_title}</h3>
    <div class="grid six">
      {#each minor ? CHORD_KEYS.slice(12) : CHORD_KEYS.slice(0, 12) as value}
        <button type="button" aria-label={keyName(value)} aria-pressed={value === draftKey} onclick={() => pickKey(value)}>{display(value)}</button>
      {/each}
    </div>
  {/if}
  {#if draftKey !== null}
    <h3>{strings.chords_in_key}</h3>
    <div class="grid four">
      {#each inKey(draftKey) as value, i}
        <button type="button" aria-pressed={!none && base === value} onclick={() => pick(value)}><span>{display(value)}</span><small>{numerals(draftKey)[i]}</small></button>
      {/each}
      <button type="button" aria-pressed={none} onclick={() => { clear(); none = true; }}>{strings.chords_none}</button>
    </div>
  {/if}
  {#if base !== null && !none}
    <h3>{addTo(base)}</h3>
    <div class="row">
      {#each endings as value}<button type="button" aria-pressed={ending === value} onclick={() => { ending = ending === value ? null : value; }}>{value}</button>{/each}
      {#if draftKey !== null}<button type="button" aria-pressed={bassOpen || bass !== null} onclick={() => { bassOpen = !bassOpen; }}>{strings.chords_bass}</button>{/if}
    </div>
    {#if bassOpen && draftKey !== null}
      <h3>{strings.chords_bass_note}</h3>
      <div class="row">
        {#each scale(draftKey) ?? [] as note}<button type="button" aria-pressed={bass === note} onclick={() => { bass = bass === note ? null : note; }}>{display(note)}</button>{/each}
      </div>
    {/if}
  {/if}
  {#if recent.length}
    <h3>{strings.chords_recent}</h3>
    <div class="row">
      {#each recent as value}<button type="button" aria-pressed={!none && base === value && ending === null && bass === null} onclick={() => pick(value)}>{display(value)}</button>{/each}
    </div>
  {/if}
  <div class="actions">
    {#if current !== null}<button type="button" class="remove" onclick={() => onapply(null, null)}>{strings.chords_remove}</button>{/if}
    <button type="button" class="ok" disabled={draftKey === null} onclick={() => onapply(chord, draftKey)}>{strings.chords_ok}</button>
  </div>
</Sheet>

<style>
  .preview { display: flex; flex-direction: column; margin: 0 0 12px; }
  .preview b { color: var(--kl-accent); }
  .preview b.empty { opacity: .35; }
  .preview span { font-size: 1.375rem; overflow-wrap: anywhere; }
  h3 { margin: 14px 0 8px; color: var(--kl-on-surface-variant); font-size: 0.8125rem; }
  .hint { color: var(--kl-on-surface-variant); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .row.two button { flex: 1; }
  .grid { display: grid; gap: 6px; }
  .six { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px; }
  .four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  button { display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 44px; min-height: 48px; padding: 0 8px; border: 1px solid var(--kl-card-border); border-radius: 12px; background: var(--kl-card-bg); color: var(--kl-on-surface); font: inherit; font-weight: 600; touch-action: manipulation; }
  .grid button { min-width: 0; padding: 0; }
  button[aria-pressed="true"] { background: var(--kl-accent); border-color: var(--kl-accent); color: var(--kl-bg); }
  small { font-weight: normal; font-size: 0.6875rem; opacity: .75; }
  .actions { position: sticky; bottom: 0; display: flex; justify-content: flex-end; gap: 8px; padding-top: 14px; background: var(--kl-sheet-bg); }
  .remove { margin-right: auto; color: var(--kl-error); }
  .ok { min-width: 104px; color: var(--kl-accent); }
  .ok:disabled { opacity: .38; }
</style>
