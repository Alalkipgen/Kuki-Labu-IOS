<script lang="ts">
  // Repeat marks: visual marks are hidden from VoiceOver; spoken words come from Android strings.
  // Chords: whole words wrap; each chord sits just over its syllable and the space opens after the lyric (W-117).
  import type { Line } from '../../domain/chordPro.ts';
  import { chordWords } from '../../state/chords.ts';
  import type { LyricLine } from '../../state/lyricLines.ts';
  import { formatString } from '../../strings.gen.ts';
  let { line, hang = true, chords, last = false }: { line: LyricLine; hang?: boolean; chords?: Line; last?: boolean } = $props();
  const chorded = $derived(chords?.marks.length ? chordWords(chords, line) : null);
  const badge = (times: number) => formatString('reader_repeat_badge', times);
</script>

<div class={["line", { hang: hang && !chorded, chorded, last }]} data-line={line.source} data-group-part={line.part}>
  {#if line.part !== 'NONE'}
    <span class={['bar', line.part]} data-repeat-bar aria-hidden="true"></span>
  {/if}
  {#if chorded}
    <span class="spoken">{line.speech}</span>
    {#each chorded as word}
      <span class="word" data-word aria-hidden="true">{#if word.times !== null}<span class="column"><span class="chord">{word.chord ?? '\u00a0'}</span><span class="syllable repeat"><span class="badge" data-repeat><span>{badge(word.times)}</span></span>{word.after}</span></span>{:else}{#each word.pieces as piece}<span class="column"><span class="chord">{piece.chord ?? '\u00a0'}</span><span class="syllable">{piece.text}</span></span>{/each}{/if}</span>
    {/each}
  {:else if line.hasMarks}
    <span class="spoken">{line.speech}</span>
    <span data-shown aria-hidden="true">{#each line.pieces as piece}{#if piece.type === 'words'}{piece.text}{:else}<span class="badge" data-repeat><span>{badge(piece.times)}</span></span>{/if}{/each}{#if line.groupTimes !== null}<span class="badge" data-repeat><span>{badge(line.groupTimes)}</span></span>{/if}</span>
  {:else}
    {line.source}
  {/if}
</div>

<style>
  .line { position: relative; }
  .hang { padding-inline-start: var(--reader-hang, .6em); text-indent: calc(0px - var(--reader-hang, .6em)); }
  .bar { position: absolute; left: -8px; top: 0; bottom: 0; width: 3px; background: var(--kl-accent); opacity: .55; }
  .bar.START, .bar.ALONE { top: 15%; }
  .bar.END, .bar.ALONE { bottom: 15%; }
  .badge { position: relative; display: inline-flex; width: 1.45em; height: 1em; align-items: center; justify-content: center; text-indent: 0; vertical-align: middle; color: var(--kl-accent); }
  .badge::before { content: ''; position: absolute; inset: 0; border-radius: 999px; background: var(--kl-accent); opacity: .14; }
  .badge > span { position: relative; font-size: .75em; font-weight: bold; line-height: 1; }
  .chorded { display: flex; flex-wrap: wrap; align-items: flex-end; row-gap: .35em; padding-bottom: calc(max(0em, var(--reader-line) * 1em - 1.25em) + .3em); }
  .chorded.last { padding-bottom: max(0em, var(--reader-line) * 1em - 1.25em); }
  :global(.centered) .chorded { justify-content: center; }
  .word { display: inline-flex; align-items: flex-end; }
  .column { display: flex; flex-direction: column; }
  .chord { padding-inline-end: 4px; margin-bottom: -.167em; color: var(--kl-accent); font-size: .72em; font-weight: bold; line-height: 1.15; white-space: pre; }
  .syllable { line-height: 1.25; white-space: pre; }
  .repeat { display: flex; align-items: center; height: 1.25em; }
  .spoken { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
