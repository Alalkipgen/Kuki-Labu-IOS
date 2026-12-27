<script lang="ts" generics="T">
  // Android's StyledSegmentedTrack in a sheet: one rounded track, the chosen segment raised.
  interface Props { label: string; options: readonly T[]; selected: T; text: (value: T) => string; disabled?: boolean; onselect: (value: T) => void }
  let { label, options, selected, text, disabled = false, onselect }: Props = $props();
</script>

<div class="track" role="group" aria-label={label}>
  {#each options as value (value)}
    <button type="button" aria-pressed={value === selected} {disabled} onclick={() => onselect(value)}>{text(value)}</button>
  {/each}
</div>

<style>
  .track {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: var(--kl-radius-track);
    background: var(--kl-hairline);
  }
  button {
    flex: 1;
    min-width: max-content;
    min-height: 44px;
    padding: 0 2px;
    border: 0;
    border-radius: var(--kl-radius-segment);
    background: transparent;
    color: var(--kl-on-surface-variant);
    font: inherit;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    touch-action: manipulation;
  }
  button[aria-pressed='true'] {
    background: var(--kl-surface);
    color: var(--kl-accent);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  }
  button:disabled {
    opacity: 0.45;
  }
</style>
