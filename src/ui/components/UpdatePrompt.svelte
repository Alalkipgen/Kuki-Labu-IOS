<script lang="ts">
  // "Update ready" (docs/DESIGN.md §9, W-61): shown while a newer app version waits.
  import { strings } from '../../strings.gen.ts';
  import Button from './Button.svelte';

  let { onreload }: { onreload: () => void } = $props();
</script>

<div class="prompt" role="status">
  <span>{strings.web_update_ready}</span>
  <Button onclick={onreload} variant="text">{strings.web_update_reload}</Button>
</div>

<style>
  .prompt {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: calc(env(safe-area-inset-bottom) + 80px); /* above the floating tab bar */
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 4px 8px 4px 20px;
    border: var(--kl-card-border-width) solid var(--kl-card-border);
    border-radius: var(--kl-radius-card);
    background: var(--kl-sheet-bg);
    color: var(--kl-on-surface);
  }
</style>
