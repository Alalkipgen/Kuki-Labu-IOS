<script lang="ts">
  // The book bar: equal segments on a glass track; names shorten only when the full ones do not
  // fit. Search passes an "All" entry (id '') first, which keeps its name, and names the group.
  import { barLabels } from '../../state/library.ts';
  import { look } from '../../state/look.svelte.ts';
  import type { BookInfo } from '../../models/hymn.ts';

  type Option = Pick<BookInfo, 'id' | 'title'>;
  interface Props { books: Option[]; selected: string; onselect: (id: string) => void; label?: string }
  let { books, selected, onselect, label }: Props = $props();
  let width = $state(0);
  let bar = $state<HTMLDivElement>();

  // The labels are measured at the buttons' computed size, which follows the app text scale (an
  // inline --kl-app-scale on <html>, W-147), so they are measured again when that changes.
  let rootStyle = $state(0);
  $effect(() => {
    const observer = new MutationObserver(() => { rootStyle += 1; });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    return () => observer.disconnect();
  });
  const labels = $derived.by(() => {
    void rootStyle;
    const index = books.findIndex((book) => book.id === selected);
    const context = document.createElement('canvas').getContext('2d');
    if (!bar || !context || !width) return books.map((book) => book.title);
    const sample = getComputedStyle(bar.querySelector('button') ?? bar);
    context.font = `600 ${sample.fontSize} ${sample.fontFamily}`;
    const room = width / books.length - 16;
    return barLabels(books, index, (names) => names.every((name) => context.measureText(name).width <= room));
  });
</script>

<div class={["bar", { pills: look.overrides.bookBarStyle === "PILLS", low: look.overrides.bookBarHeight === "COMPACT" }]} role={label ? 'group' : undefined} aria-label={label} bind:this={bar} bind:clientWidth={width}>
  {#each books as book, i (book.id)}
    <button type="button" aria-pressed={book.id === selected} aria-label={book.title} onclick={() => onselect(book.id)}>
      {book.id ? labels[i] : book.title}
    </button>
  {/each}
</div>

<style>
  .bar {
    display: flex;
    gap: 2px;
    padding: 2px;
    border: var(--kl-card-border-width) solid var(--kl-pill-inactive-border);
    border-radius: var(--kl-radius-track);
    background: var(--kl-pill-inactive-bg);
    box-shadow: var(--kl-shadow);
    -webkit-backdrop-filter: var(--kl-blur);
    backdrop-filter: var(--kl-blur);
  }
  button {
    flex: 1;
    min-width: 0;
    min-height: 48px;
    overflow: hidden;
    padding: 0 6px;
    border: 0;
    border-radius: var(--kl-radius-segment);
    background: transparent;
    color: var(--kl-pill-inactive-text);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 500;
    white-space: nowrap;
    text-overflow: ellipsis;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  /* The Customizer's Pills (each book its own pill) and Compact height (W-138). */
  .pills {
    gap: 8px;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .pills button {
    border: var(--kl-card-border-width) solid var(--kl-pill-inactive-border);
    border-radius: var(--kl-radius-track);
    background: var(--kl-pill-inactive-bg);
  }
  .low button {
    min-height: 40px;
  }
  button[aria-pressed='true'] {
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
    font-weight: 600;
  }
</style>
