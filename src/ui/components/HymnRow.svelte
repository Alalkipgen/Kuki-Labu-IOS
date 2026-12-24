<script lang="ts">
  // A hymn in a list: its number in the accent colour and its title, a link to the reader. Lists set
  // --digits to the widest number so the titles line up (Android's panel row).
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

<a href={path} data-row draggable="false" onclick={open}>
  <span class="number">{number}</span>
  <span class="text"><span class="title">{title}</span>{@render children?.()}</span>
</a>

<style>
  a {
    display: flex;
    gap: 6px;
    align-items: center;
    min-height: 52px;
    box-sizing: border-box;
    padding: 12px 14px;
    color: var(--kl-on-surface);
    text-decoration: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  a:active {
    background: var(--kl-hairline);
  }
  .number {
    flex: none;
    width: calc(var(--digits, 3) * 0.62em + 8px);
    color: var(--kl-accent);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
</style>
