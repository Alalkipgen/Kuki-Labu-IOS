<script lang="ts">
  // A hymn in a list: its number and title, a link to the reader.
  import type { Snippet } from 'svelte';
  import { router } from '../../state/router.svelte.ts';

  interface Props { bookId: string; number: number; title: string; onopen?: () => void; children?: Snippet }
  let { bookId, number, title, onopen, children }: Props = $props();
  const path = $derived(`/reader/${bookId}/${number}`);

  function open(event: MouseEvent): void {
    event.preventDefault();
    onopen?.();
    router.open(path);
  }
</script>

<a href={path} onclick={open}>
  <span class="number">{number}</span>
  <span class="text"><span class="title">{title}</span>{@render children?.()}</span>
</a>

<style>
  a {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 56px;
    padding: 6px 12px;
    color: var(--kl-on-surface);
    text-decoration: none;
    touch-action: manipulation;
  }
  .number {
    flex: none;
    min-width: 44px;
    padding: 2px 4px;
    border: 1px solid var(--kl-badge-border);
    border-radius: var(--kl-radius-badge);
    background: var(--kl-badge-bg);
    color: var(--kl-badge-text);
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title {
    overflow-wrap: anywhere;
  }
</style>
