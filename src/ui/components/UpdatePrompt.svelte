<script lang="ts">
  // "Update ready" (docs/DESIGN.md §9, W-61): shown while a newer app version waits.
  import { strings } from '../../strings.gen.ts';
  import Button from './Button.svelte';

  // lifted: above the Library's # button; docked: the first row of the reader dock's note column.
  let { onreload, lifted = false, docked = false }: { onreload: () => void; lifted?: boolean; docked?: boolean } = $props();
</script>

<div class={['prompt', lifted && 'lifted', docked && 'docked']} role="status">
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
  .lifted { bottom: calc(env(safe-area-inset-bottom) + 152px); } /* # button: 84 + 56 + 12 */
  .docked { position: static; box-sizing: border-box; width: 100%; box-shadow: var(--kl-shadow); }
</style>
