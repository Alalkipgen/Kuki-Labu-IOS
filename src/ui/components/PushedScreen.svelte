<script lang="ts">
  // A screen over the tabs (docs/DESIGN.md §2): slides in from the right, with a Back button.
  import type { Snippet } from 'svelte';
  import type { ReaderCanvas } from '../../models/readerBackground.ts';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fly } from 'svelte/transition';
  import { strings } from '../../strings.gen.ts';
  import Icon from './Icon.svelte';

  // bar={false}: the screen draws its own top bar (the reader's, with Aa and ⋮).
  let { onback, children, background = null, focus = false, bar = true, scroll = $bindable() }: { scroll?: HTMLElement; onback: () => void; children?: Snippet; background?: ReaderCanvas | null; focus?: boolean; bar?: boolean } = $props();
  // A leaving screen takes no taps while it slides out: iOS 15.4 could hit its stale buttons. An
  // interrupted outro plays the intro back, which clears the flag so taps never stay blocked.
  let leaving = $state(false);
  const slide = () => ({ x: globalThis.innerWidth, opacity: 1, duration: prefersReducedMotion.current ? 0 : 300 });
</script>

<!-- A page tint colours the page parts (class "paged"), not the sheets over it, which keep the theme's colours. -->
<div class={['screen', { leaving }]} transition:fly={slide()} onintrostart={() => { leaving = false; }} onoutrostart={() => { leaving = true; }} style:--kl-bg={background?.canvas} style:--reader-ink={background?.text}
  style:--reader-meta={background?.meta} style:--reader-accent={background?.accent} style:--reader-chorus={background?.chorus} style:--reader-dock={background?.canvas}>
  {#if bar && !focus}<header class="paged">
    <button type="button" aria-label={strings.reader_back} onclick={onback}><Icon name="arrowBack" /></button>
  </header>{/if}
  <main bind:this={scroll}>{@render children?.()}</main>
</div>

<style>
  .screen {
    --page-ink: var(--reader-ink, var(--kl-on-surface));
    --page-meta: var(--reader-meta, var(--kl-on-surface-variant));
    --page-accent: var(--reader-accent, var(--kl-accent));
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--kl-bg);
  }
  .leaving { pointer-events: none; }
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
