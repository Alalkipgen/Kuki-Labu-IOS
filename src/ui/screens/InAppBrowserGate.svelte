<script lang="ts">
  // in-app-browser-gate (docs/DESIGN.md §8): another app's browser cannot add to the Home Screen.
  import { app } from '../../state/app.svelte.ts';
  import { strings } from '../../strings.gen.ts';
  import Button from '../components/Button.svelte';

  let result = $state<string | null>(null);

  async function copy(): Promise<void> {
    result = (await app.copyLink()) ? strings.web_inapp_copied : strings.web_inapp_copy_failed;
  }
</script>

<main>
  <h1>{strings.web_inapp_title}</h1>
  <p>{strings.web_inapp_body}</p>
  <p class="link">{app.link}</p>
  <Button onclick={copy}>{strings.web_inapp_copy}</Button>
  <p role="status">{result}</p>
</main>

<style>
  main {
    max-width: 480px;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + 24px) calc(env(safe-area-inset-right) + 20px)
      calc(env(safe-area-inset-bottom) + 24px) calc(env(safe-area-inset-left) + 20px);
  }
  h1 {
    font-size: 1.75rem;
  }
  .link {
    user-select: all;
    -webkit-user-select: all;
    overflow-wrap: anywhere;
  }
</style>
