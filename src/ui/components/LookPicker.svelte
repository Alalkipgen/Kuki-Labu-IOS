<script lang="ts">
  // The look of the lyrics page (Android's Look section): layout cards, then the page colours as
  // round swatches, Auto half white and half the style's own tint.
  import type { Snippet } from 'svelte';
  import { readerBackground } from '../../models/readerBackground.ts';
  import { READER_LAYOUTS } from '../../models/readerLocalSettings.ts';
  import { strings } from '../../strings.gen.ts';
  import { layoutLabel } from './styleLabels.ts';
  import LayoutSketch from './LayoutSketch.svelte';

  // children: more choices between the layouts and the page colours (the reader's themes).
  interface Props { layout: string; background: number; disabled?: boolean; onlayout: (value: string) => void; onbackground: (value: number) => void; children?: Snippet }
  let { layout, background, disabled = false, onlayout, onbackground, children }: Props = $props();
  const swatches = [strings.background_auto, strings.background_sky, strings.background_lavender, strings.background_cream, strings.background_mint, strings.background_night];
  const fill = (index: number) => readerBackground(index)?.canvas ?? 'linear-gradient(90deg, #fff 50%, var(--kl-accent-soft) 50%)';
</script>

<h3>{strings.web_reader_layout}</h3>
<div class="layouts" role="group" aria-label={strings.web_reader_layout}>
  {#each READER_LAYOUTS as value (value)}
    <button type="button" aria-pressed={layout === value} {disabled} onclick={() => onlayout(value)}>
      <LayoutSketch {value} />{layoutLabel(value)}
    </button>
  {/each}
</div>
{@render children?.()}
<h3>{strings.reader_look_background}</h3>
<div class="swatches" role="group" aria-label={strings.reader_look_background}>
  {#each swatches as name, index (name)}
    <button type="button" aria-pressed={background === index} {disabled} onclick={() => onbackground(index)}>
      <span class="dot" style:background={fill(index)}></span>{name}
    </button>
  {/each}
</div>

<style>
  h3 {
    margin: 18px 4px 8px;
    color: var(--kl-on-surface-variant);
    font-size: 0.8125rem;
    font-weight: 600;
  }
  .layouts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 8px;
  }
  .layouts button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 8px 6px;
    border: 1px solid var(--kl-hairline);
    border-radius: var(--kl-radius-tile);
    background: var(--kl-surface);
    color: var(--kl-on-surface);
    font: inherit;
    font-size: 0.75rem;
    touch-action: manipulation;
  }
  .layouts button[aria-pressed='true'] {
    border-color: var(--kl-accent);
    box-shadow: 0 0 0 1px var(--kl-accent);
    color: var(--kl-accent);
    font-weight: 600;
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    row-gap: 8px;
  }
  .swatches button {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: max-content;
    min-height: 44px;
    padding: 2px 0;
    border: 0;
    background: transparent;
    color: var(--kl-on-surface-variant);
    font: inherit;
    font-size: 0.6875rem;
    touch-action: manipulation;
  }
  .dot {
    box-sizing: border-box;
    width: 42px;
    margin: 0 1px;
    height: 42px;
    border: 1px solid var(--kl-hairline);
    border-radius: 50%;
  }
  .swatches button[aria-pressed='true'] {
    color: var(--kl-accent);
    font-weight: 600;
  }
  .swatches button[aria-pressed='true'] .dot {
    box-shadow: 0 0 0 3px var(--kl-surface), 0 0 0 5px var(--kl-accent);
  }
  button:disabled {
    opacity: 0.45;
  }
</style>
