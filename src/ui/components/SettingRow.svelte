<script lang="ts">
  // One Settings row (Android's SettingsRow): the accent tile, the title, a muted value and the
  // chevron of a row that opens something. With onfile the row picks a file instead.
  import type { Snippet } from 'svelte';
  import type { SymbolName } from '../../theme/icons.ts';
  import Icon from './Icon.svelte';

  interface Props { icon?: SymbolName; title: string; value?: string; pill?: boolean; disabled?: boolean; accept?: string; onclick?: () => void; onfile?: (file: File) => void; children?: Snippet }
  let { icon, title, value = '', pill = false, disabled = false, accept, onclick, onfile, children }: Props = $props();
</script>

{#snippet body()}
  <span class="icon-tile" aria-hidden="true">{#if children}{@render children()}{:else if icon}<Icon name={icon} />{/if}</span>
  <span class="text"><span class="title">{title}</span>{#if value}<span class={["value", { pill }]}>{value}</span>{/if}</span><span class="chevron"><Icon name="chevronRight" /></span>
{/snippet}

{#if onfile}
  <label class={["row", { off: disabled }]}>{@render body()}<input class="unseen" type="file" {accept} {disabled} onchange={(event) => {
    const file = event.currentTarget.files?.item(0); event.currentTarget.value = ''; if (file) onfile(file);
  }} /></label>
{:else}
  <button type="button" class="row" {disabled} {onclick}>{@render body()}</button>
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 62px;
    box-sizing: border-box;
    padding: 10px 12px 10px 14px;
    border: 0;
    background: transparent;
    color: var(--kl-on-surface);
    font: inherit;
    text-align: start;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .row:active {
    background: var(--kl-hairline);
  }
  .row:focus-within {
    outline: 2px solid var(--kl-accent-ring);
    outline-offset: -2px;
  }
  .row:disabled,
  .off {
    opacity: 0.45;
  }
  /* Title and value share a line when they fit; otherwise the value moves under the title. */
  .text {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 12px;
    min-width: 0;
  }
  .title {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: break-word;
  }
  .value {
    max-width: 100%;
    color: var(--kl-on-surface-variant);
  }
  .pill {
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--kl-accent-soft);
    color: var(--kl-accent);
    font-size: 0.8125rem;
    font-weight: 600;
  }
  .chevron {
    display: flex;
    flex: none;
    color: var(--kl-on-surface-variant);
  }
  .chevron :global(svg) {
    width: 22px;
    height: 22px;
  }
</style>
