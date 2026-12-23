<script lang="ts">
  import Sheet from './Sheet.svelte';
  import type { HymnUpdateAdapter } from '../../models/hymnUpdateAdapter.ts';
  import { installHymns } from '../../state/hymnInstall.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  let { adapter, storageEstimate, onclose }: { adapter: HymnUpdateAdapter; storageEstimate: () => Promise<number | null>; onclose: () => void } = $props();
  let usage = $state<number | null>(null), phase = $state('initial'), version = $state(0), busy = $state(false);
  $effect(() => { let active = true; void storageEstimate().then((value) => { if (active) usage = value; }); return () => { active = false; }; });
  const storageLabel = (value: number) => formatString('web_storage_used', (value / 1048576).toFixed(1));
  const versionLabel = (value: number) => formatString('hymns_new', value);
  async function check() {
    if (busy) return; busy = true;
    try { const result = await adapter.check(); phase = result.kind; if ('manifest' in result) version = result.manifest.dataVersion; }
    catch { phase = 'error'; } finally { busy = false; }
  }
  async function install() {
    if (busy) return; busy = true;
    try {
      const done = await installHymns(adapter, storageEstimate); phase = done.phase;
      if (done.usage !== undefined) usage = done.usage;
    }
    catch { phase = 'error'; } finally { busy = false; }
  }
</script>
<Sheet title={strings.hymns_title} closeLabel={strings.settings_close} {onclose}>
  <p>{usage === null ? strings.web_storage_unknown : storageLabel(usage)}</p>
  {#if phase === 'unavailable'}<p role="status">{strings.web_hymn_unavailable}</p>
  {:else if phase === 'upToDate'}<p role="status">{strings.hymns_up_to_date}</p>
  {:else if phase === 'available'}<p role="status">{versionLabel(version)}</p><button type="button" disabled={busy} onclick={install}>{strings.hymns_download}</button>
  {:else if phase === 'needsAppUpdate'}<p role="status">{strings.hymns_needs_app}</p>
  {:else if phase === 'imported'}<p role="status">{strings.hymns_done}</p>
  {:else if phase !== 'initial'}<p role="alert">{strings.hymns_error}</p>{/if}
  <button type="button" disabled={busy} onclick={check}>{strings.web_hymn_check}</button>
</Sheet>
<style>button { min-height: 44px; min-width: 44px; font: inherit; touch-action: manipulation; }</style>
