<script lang="ts" module>
  import { strings } from '../../strings.gen.ts';
  // Android's lyrics pickers (W-140): the header, verse and chorus choices, each a name and a caption.
  export const LYRICS_PICKS = [
    { field: 'lyricsHeaderStyle', kind: 'header', title: strings.customizer_lyrics_header, names: [strings.header_compact, strings.header_comfortable, strings.header_classic], subs: [strings.header_number_chip, strings.header_title_card, strings.header_big_number] },
    { field: 'lyricsVerseStyle', kind: 'verse', title: strings.customizer_lyrics_verse, names: [strings.verse_inline, strings.verse_drop, strings.verse_label], subs: [strings.verse_number_in_line, strings.verse_big_numeral, strings.verse_heading] },
    { field: 'lyricsChorusStyle', kind: 'chorus', title: strings.customizer_lyrics_chorus, names: [strings.chorus_band, strings.chorus_bracket, strings.chorus_card], subs: [strings.chorus_tinted_band, strings.chorus_side_bracket, strings.chorus_in_a_card] },
  ] as const;
  export type SketchKind = (typeof LYRICS_PICKS)[number]['kind'];
</script>

<script lang="ts">
  // Android's sketch of a lyrics style: the top of the page, two verses, or a chorus between
  // verses, drawn small on a pale page. Decorative; the tile around it names the choice.
  import { formatString } from '../../strings.gen.ts';
  import Icon from './Icon.svelte';

  let { kind, value }: { kind: SketchKind; value: string } = $props();
  const verse = (n: number) => formatString('reader_verse', n);
</script>

<span class={['paper', { center: value === 'CLASSIC' }]} aria-hidden="true">
  {#if kind === 'header'}
    <span class="row"><b class="dot"></b><span class="mid">{#if value === 'COMFORTABLE'}<em class="n">2</em>{/if}</span><b class="dot"></b><b class="dot"></b></span>
    {#if value === 'COMPACT'}
      <span class="row"><em class="chip">2</em><i class="f" style="width:16px"></i><i class="t" style="width:12px"></i></span>
      <i style="width:90%"></i><i style="width:55%"></i><i class="f" style="width:85%;margin-top:2px"></i><i class="f" style="width:70%"></i>
    {:else if value === 'COMFORTABLE'}
      <span class="card"><i class="f" style="width:13px"></i><i style="width:90%"></i><i style="width:55%"></i><i class="t" style="width:18px;height:5px"></i></span><i class="f" style="width:85%"></i>
    {:else}
      <span class="row"><i class="rule"></i><em class="big">2</em><i class="rule"></i></span>
      <i class="f" style="width:26px"></i><i style="width:80%"></i><i style="width:50%"></i><b class="orn"></b><i class="f" style="width:85%"></i>
    {/if}
  {:else if kind === 'verse'}
    {#each [1, 2] as n (n)}
      <span class="v">
        {#if value === 'DROP'}
          <span class="row top"><em class="drop">{n}</em><span class="col"><i class="l" style="width:90%"></i><i class="l" style="width:95%"></i><i class="l" style:width={n === 1 ? '65%' : '50%'}></i></span></span>
        {:else}
          {#if value === 'LABEL'}<em class="label">{verse(n)}</em><i class="l" style="width:90%"></i>
          {:else}<span class="row"><em>{n}</em><i class="l" style="width:85%"></i></span><i class="l" style="width:95%"></i>{/if}
          <i class="l" style:width={n === 1 ? '70%' : '55%'}></i>
        {/if}
      </span>
    {/each}
  {:else}
    <i class="l" style="width:60%"></i>
    <span class={value.toLowerCase()}>
      <span class="row">{#if value !== 'BRACKET'}<Icon name={value === 'CARD' ? 'musicNote' : 'repeat'} />{/if}<i class="t tag"></i></span>
      <span class="col"><i class="l" style="width:85%"></i><i class="l" style="width:60%"></i></span>
    </span>
    <i class="l" style="width:80%"></i>
  {/if}
</span>

<style>
  .paper { display: flex; flex-direction: column; gap: 4px; box-sizing: border-box; width: 100%; height: 92px; padding: 7px 8px; overflow: hidden; border-radius: 12px; background: var(--kl-neighbour); text-align: start; }
  .center { align-items: center; }
  .row { display: flex; align-items: center; gap: 4px; width: 100%; }
  .center .row { justify-content: center; }
  .top { align-items: flex-start; }
  .col { display: flex; flex: 1; flex-direction: column; gap: 4px; }
  .top .col { padding-top: 3px; }
  i { display: block; flex: none; height: 4px; border-radius: 9px; background: var(--kl-on-surface); opacity: 0.82; }
  i.l { height: 3.5px; }
  i.f { height: 2.5px; background: var(--kl-on-surface-variant); opacity: 0.32; }
  i.t { height: 3px; background: var(--kl-accent); opacity: 0.5; }
  .rule { width: 9px; height: 1.25px; background: var(--kl-accent); opacity: 0.4; }
  .dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--kl-on-surface-variant); opacity: 0.32; }
  .mid { flex: 1; text-align: center; }
  .orn { width: 4px; height: 4px; border-radius: 50%; background: var(--kl-accent); opacity: 0.45; }
  em { color: var(--kl-accent); font-size: 0.5625rem; font-style: normal; font-weight: 700; line-height: 10px; font-variant-numeric: tabular-nums; }
  .n { font-size: 0.625rem; font-weight: 600; }
  .chip { padding: 0 5px; border-radius: 4px; background: var(--kl-accent-soft); font-size: 0.6875rem; line-height: 14px; }
  .big { font-size: 1.0625rem; line-height: 17px; }
  .drop { flex: 0 0 13px; font-size: 1.1875rem; font-weight: 900; line-height: 19px; text-align: end; }
  .label { font-size: 0.5rem; font-style: italic; font-weight: 600; line-height: 9px; }
  .v { display: flex; flex-direction: column; gap: 4px; }
  .v + .v { margin-top: 3px; }
  .card, .band, .bracket { display: flex; flex-direction: column; gap: 4px; margin: 1px 0; }
  .card, .band { padding: 5px; border-radius: 7px; background: var(--kl-accent-soft); }
  .card { border: 1px solid var(--kl-hairline); }
  .band { border-left: 2px solid var(--kl-accent); }
  .band .col { padding-left: 9px; }
  .bracket { position: relative; margin-left: 7px; }
  .bracket::before { content: ''; position: absolute; top: 0; bottom: 0; left: -4px; width: 3px; border: 1.25px solid var(--kl-accent); border-right: 0; border-radius: 1px 0 0 1px; }
  i.tag { width: 13px; height: 2.5px; opacity: 1; }
  .paper :global(svg) { flex: none; width: 7px; height: 7px; color: var(--kl-accent); }
</style>
