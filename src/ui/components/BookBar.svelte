<script lang="ts">
  // The book bar: equal segments; names shorten only when the full ones do not fit.
  import { barLabels } from '../../state/library.ts';
  import type { BookInfo } from '../../models/hymn.ts';

  interface Props { books: BookInfo[]; selected: string; onselect: (id: string) => void }
  let { books, selected, onselect }: Props = $props();
  let width = $state(0);
  let bar = $state<HTMLDivElement>();

  const labels = $derived.by(() => {
    const index = books.findIndex((book) => book.id === selected);
    const context = document.createElement('canvas').getContext('2d');
    if (!bar || !context || !width) return books.map((book) => book.title);
    context.font = `600 14px ${getComputedStyle(bar).fontFamily}`;
    const room = width / books.length - 16;
    return barLabels(books, index, (names) => names.every((name) => context.measureText(name).width <= room));
  });
</script>

<div class="bar" bind:this={bar} bind:clientWidth={width}>
  {#each books as book, i (book.id)}
    <button type="button" aria-pressed={book.id === selected} aria-label={book.title} onclick={() => onselect(book.id)}>
      {labels[i]}
    </button>
  {/each}
</div>

<style>
  .bar {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: var(--kl-pill-inactive-bg);
  }
  button {
    flex: 1;
    min-width: 0;
    min-height: 40px;
    overflow: hidden;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--kl-pill-inactive-text);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
    touch-action: manipulation;
  }
  button[aria-pressed='true'] {
    background: var(--kl-pill-active-bg);
    color: var(--kl-pill-active-text);
  }
</style>
