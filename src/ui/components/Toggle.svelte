<script lang="ts">
  // A switch row (Android's ToggleRow and AppSwitch): the whole row toggles and reads as one
  // switch. The pill shows the saved value; a change waits for the caller to save it.
  import type { SymbolName } from '../../theme/icons.ts';
  import Icon from './Icon.svelte';

  interface Props { label: string; checked: boolean; disabled?: boolean; icon?: SymbolName; onchange: (next: boolean) => void }
  let { label, checked, disabled = false, icon, onchange }: Props = $props();
</script>

<label class="toggle">
  {#if icon}<span class="icon-tile" aria-hidden="true"><Icon name={icon} /></span>{/if}
  <span class="label">{label}</span>
  <input type="checkbox" role="switch" {checked} {disabled} onchange={(event) => {
    const next = event.currentTarget.checked; event.currentTarget.checked = checked; onchange(next);
  }} />
</label>

<style>
  .toggle {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 56px;
    box-sizing: border-box;
    padding: 6px 14px;
    color: var(--kl-on-surface);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .label {
    flex: 1;
    min-width: 0;
  }
  input {
    flex: none;
    width: 52px;
    height: 32px;
    margin: 0;
    border-radius: 999px;
    -webkit-appearance: none;
    appearance: none;
    background: radial-gradient(circle at 16px 50%, var(--kl-on-surface-variant) 8px, rgba(0, 0, 0, 0) 9px), var(--kl-hairline);
    box-shadow: inset 0 0 0 2px var(--kl-on-surface-variant);
  }
  input:checked {
    background: radial-gradient(circle at 36px 50%, var(--kl-on-accent) 12px, rgba(0, 0, 0, 0) 13px), var(--kl-accent);
    box-shadow: none;
  }
  input:disabled {
    opacity: 0.45;
  }
  .toggle:focus-within {
    outline: 2px solid var(--kl-accent-ring);
    outline-offset: -2px;
  }
</style>
