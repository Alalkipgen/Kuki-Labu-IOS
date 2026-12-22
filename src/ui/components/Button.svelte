<script lang="ts">
  // The base button: 48 px tall (docs/DESIGN.md §10), filled or text.
  import type { Snippet } from 'svelte';

  interface Props { onclick: () => void; children: Snippet; variant?: 'filled' | 'text'; disabled?: boolean }
  let { onclick, children, variant = 'filled', disabled = false }: Props = $props();
</script>

<button type="button" class={variant} {disabled} {onclick}>{@render children()}</button>

<style>
  button {
    min-height: 48px;
    min-width: 48px;
    padding: 0 20px;
    border: 0;
    border-radius: 999px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
  }
  .filled {
    background: var(--kl-accent);
    color: var(--kl-on-accent);
  }
  button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .text {
    background: transparent;
    color: var(--kl-accent);
  }
</style>
