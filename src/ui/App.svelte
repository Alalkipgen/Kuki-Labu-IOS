<script lang="ts">
  // The app frame. Screens arrive item by item (docs/PLAN.md Phase 3).
  import { app } from '../state/app.svelte.ts';
  import { strings } from '../strings.gen.ts';
  import UpdatePrompt from './components/UpdatePrompt.svelte';
</script>

<main>
  <h1>{strings.app_name}</h1>
</main>

{#if app.updateReady}
  <UpdatePrompt onreload={() => app.applyUpdate()} />
{/if}

<style>
  main {
    padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px)
      calc(env(safe-area-inset-bottom) + 16px) calc(env(safe-area-inset-left) + 16px);
  }
  h1 {
    margin: 0;
    font-size: 28px;
  }
</style>
