<script lang="ts">
  // Chord editor: every word is a button; a tap picks its chord, saved as you go (W-118).
  import { untrack } from 'svelte';
  import { type Hymn, type Line } from '../../domain/chordPro.ts';
  import { chordOver, withChord, words, type Word } from '../../domain/chordSheet.ts';
  import { groupParts } from '../../domain/repeatMarks.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import ChordPalette from './ChordPalette.svelte';
  import Sheet from './Sheet.svelte';

  let { start, canDelete, bookChords, onchange, ondelete, ondone }: {
    start: { chords: Hymn; key: string | null }; canDelete: boolean; bookChords: boolean;
    onchange: (key: string | null, chords: Hymn) => void; ondelete: () => void; ondone: () => void;
  } = $props();
  let chords = $state.raw(untrack(() => start.chords));
  let key = $state(untrack(() => start.key));
  let target = $state.raw<{ verse: number; line: number; word: Word; chord: string | null } | null>(null);
  let confirm = $state(false);
  let recent = $state.raw<string[]>([]);
  const stanzas = $derived([...chords.verses.map((lines, verse) => ({ verse, lines })), ...(chords.chorus ? [{ verse: -1, lines: chords.chorus }] : [])]
    .map((stanza) => ({ ...stanza, groups: groupParts(stanza.lines.map((line) => line.text)) })));
  const label = (verse: number) => verse < 0 ? strings.reader_chorus : formatString('reader_verse', verse + 1);
  const spoken = (word: Word, chord: string | null) => chord ? formatString('chords_word_with', word.text, chord) : formatString('chords_word_none', word.text);
  const badge = (times: number) => formatString('reader_repeat_badge', times);
  // Repeat marks between a word and the next show as ×n with no chord over them.
  function parts(line: Line) {
    const found = words(line.text);
    return found.map((word, i) => ({
      word, chord: chordOver(line, word),
      marks: [...line.text.slice(word.at + word.text.length, found[i + 1]?.at ?? line.text.length).matchAll(/\(([2-9])\)/g)].map((match) => Number(match[1])),
    }));
  }
  function apply(chord: string | null, picked: string | null): void {
    if (!target) return;
    chords = withChord(chords, target.verse, target.line, target.word, chord);
    if (picked !== null) key = picked;
    if (chord !== null) recent = [chord, ...recent.filter((item) => item !== chord)].slice(0, 4);
    target = null;
    onchange(key, chords);
  }
  function show(dialog: HTMLDialogElement): () => void {
    const opener = document.activeElement;
    // A remount or a second attach never throws on an already open dialog (iOS 15.4).
    if (!dialog.open) try { dialog.showModal(); } catch { /* detached or already open: nothing to show */ }
    return () => { if (dialog.open) dialog.close(); if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }); };
  }
</script>

<svelte:window onpopstate={ondone} />

<dialog aria-label={strings.reader_edit_chords} {@attach show} oncancel={(event) => { event.preventDefault(); ondone(); }}>
  <header>
    <button type="button" class="delete" disabled={!canDelete} onclick={() => (confirm = true)}>{strings.chords_delete}</button>
    <button type="button" class="done" onclick={ondone}>{strings.reader_setlist_done}</button>
  </header>
  <p class="hint">{strings.chords_editor_hint}</p>
  {#each stanzas as stanza (stanza.verse)}
    <section aria-label={label(stanza.verse)}>
      <h2>{label(stanza.verse)}</h2>
      {#each stanza.lines as line, lineIndex}
        <div class={['line', { group: stanza.groups[lineIndex] !== 'NONE' }]}>
          {#each parts(line) as part}
            <button type="button" class="word" aria-label={spoken(part.word, part.chord)} onclick={() => { target = { verse: stanza.verse, line: lineIndex, word: part.word, chord: part.chord }; }}>
              <span class={['chord', { empty: !part.chord }]}>{part.chord ?? '+'}</span><span class="lyric">{part.word.text}</span>
            </button>
            {#each part.marks as times}<span class="mark">{badge(times)}</span>{/each}
          {/each}
        </div>
      {/each}
    </section>
  {/each}
  {#if target}
    <ChordPalette word={target.word.text} current={target.chord} songKey={key} {recent} onapply={apply} onclose={() => (target = null)} />
  {/if}
  {#if confirm}
    <Sheet title={strings.chords_delete_title} closeLabel={strings.jump_cancel} onclose={() => (confirm = false)}>
      <p>{bookChords ? strings.chords_delete_body_book : strings.chords_delete_body}</p>
      <div class="ask">
        <button type="button" onclick={() => (confirm = false)}>{strings.jump_cancel}</button>
        <button type="button" class="delete" onclick={ondelete}>{strings.chords_delete}</button>
      </div>
    </Sheet>
  {/if}
</dialog>

<style>
  dialog { box-sizing: border-box; width: 100%; max-width: 100%; height: 100%; max-height: 100%; margin: 0; border: 0;
    padding: env(safe-area-inset-top) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 24px) calc(env(safe-area-inset-left) + 16px);
    background: var(--kl-bg); color: var(--kl-on-surface); overflow-y: auto; }
  header { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; gap: 8px; padding: 8px 0; background: var(--kl-bg); }
  button { min-width: 44px; min-height: 44px; border: 0; border-radius: 999px; padding: 0 16px; background: var(--kl-icon-button-bg); color: var(--kl-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  .delete { color: var(--kl-error); }
  button:disabled { opacity: .38; }
  .hint { color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  h2 { margin: 16px 0 4px; color: var(--kl-accent); font-size: 0.75rem; letter-spacing: 1.2px; text-transform: uppercase; }
  .line { display: flex; flex-wrap: wrap; align-items: flex-end; padding: 2px 0; }
  .line.group { padding-left: 8px; border-left: 3px solid var(--kl-accent); }
  .word { display: flex; flex-direction: column; align-items: flex-start; border-radius: 8px; padding: 2px 3px; background: transparent; color: var(--kl-on-surface); font-weight: normal; }
  .chord { color: var(--kl-accent); font-size: .72em; font-weight: bold; line-height: 1.15; }
  .chord.empty { opacity: .35; }
  .lyric { line-height: 1.25; border-bottom: 1.5px dotted var(--kl-accent); overflow-wrap: anywhere; text-align: start; }
  .mark { align-self: flex-end; padding: 0 4px 4px; color: var(--kl-accent); font-size: .75em; font-weight: bold; }
  .ask { display: flex; justify-content: flex-end; gap: 8px; }
</style>
