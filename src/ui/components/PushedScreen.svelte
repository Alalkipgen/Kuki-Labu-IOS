<script lang="ts">
  // A screen over the tabs (docs/DESIGN.md §2): slides in from the right, with a Back button.
  import type { Snippet } from 'svelte';
  import type { ReaderCanvas } from '../../models/readerBackground.ts';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fly } from 'svelte/transition';
  import { strings } from '../../strings.gen.ts';
  import Icon from './Icon.svelte';

  let { onback, children, background = null, focus = false, scroll = $bindable() }: { scroll?: HTMLElement; onback: () => void; children?: Snippet; background?: ReaderCanvas | null; focus?: boolean } = $props();
  const slide = () => ({ x: globalThis.innerWidth, opacity: 1, duration: prefersReducedMotion.current ? 0 : 300 });
</script>

<div class="screen" transition:fly={slide()} style:--kl-bg={background?.canvas} style:--kl-on-surface={background?.text}
  style:--kl-on-surface-variant={background?.meta} style:--kl-accent={background?.accent} style:--reader-chorus={background?.chorus}>
  {#if !focus}<header>
    <button type="button" aria-label={strings.reader_back} onclick={onback}><Icon name="arrowBack" /></button>
  </header>{/if}
  <main bind:this={scroll}>{@render children?.()}</main>
</div>

<style>
  .screen {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--kl-bg);
  }
  header {
    padding: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
  }
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    margin: 4px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--kl-on-surface);
    touch-action: manipulation;
  }
  main {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
  }
</style>
