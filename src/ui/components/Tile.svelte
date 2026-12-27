<script lang="ts">
  // A Customizer choice (Android's option tiles): a sample, its name and a check when chosen, as
  // one radio in its card's group. A chosen tile takes the chorus fill and an accent frame.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props { label: string; sub?: string; selected: boolean; disabled?: boolean; onclick: () => void; children?: Snippet }
  let { label, sub = '', selected, disabled = false, onclick, children }: Props = $props();
</script>

<button type="button" class="tile" data-page role="radio" aria-checked={selected} {disabled} {onclick}>
  {#if children}<span class="sample" aria-hidden="true">{@render children()}</span>{/if}
  <span class="name"><span class="label">{label}</span>{#if selected}<Icon name="check" />{/if}</span>
  {#if sub}<span class="sub">{sub}</span>{/if}
</button>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    min-height: 48px;
    box-sizing: border-box;
    padding: 9px;
    border: 1px solid var(--kl-tile-border, var(--kl-hairline));
    border-radius: min(var(--kl-radius-card), 14px);
    background: var(--kl-card-bg);
    color: var(--kl-on-surface);
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: start;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .tile[aria-checked='true'] {
    padding: 8px;
    border: 2px solid var(--kl-accent);
    background: var(--kl-chorus-bg);
    color: var(--kl-accent);
  }
  .tile:disabled {
    opacity: 0.45;
  }
  .sample {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 30px;
  }
  .name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .label {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .name :global(svg) {
    flex: none;
    width: 14px;
    height: 14px;
  }
  .sub {
    margin-top: -5px;
    color: var(--kl-on-surface-variant);
    font-size: 0.75rem;
    font-weight: 400;
  }
</style>
