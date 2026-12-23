<script lang="ts">
  // Repeat marks: visual marks are hidden from VoiceOver; spoken words come from Android strings.
  import type { LyricLine } from '../../state/lyricLines.ts';
  import { formatString } from '../../strings.gen.ts';
  let { line, hang = true }: { line: LyricLine; hang?: boolean } = $props();
  const badge = (times: number) => formatString('reader_repeat_badge', times);
</script>

<div class={["line", { hang }]} data-line={line.source} data-group-part={line.part}>
  {#if line.part !== 'NONE'}
    <span class={['bar', line.part]} data-repeat-bar aria-hidden="true"></span>
  {/if}
  {#if line.hasMarks}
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
  .spoken { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
