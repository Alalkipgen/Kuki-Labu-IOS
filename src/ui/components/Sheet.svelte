<script lang="ts">
  // A bottom sheet as a modal <dialog> (docs/DESIGN.md §10): it takes focus and returns it on close.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props { title: string; closeLabel: string; onclose: () => void; children: Snippet }
  let { title, closeLabel, onclose, children }: Props = $props();
  const id = $props.id();

  function show(dialog: HTMLDialogElement): () => void {
    const opener = document.activeElement;
    // A remount or a second attach never throws on an already open dialog (iOS 15.4).
    if (!dialog.open) try { dialog.showModal(); } catch { /* detached or already open: nothing to show */ }
    return () => {
      if (dialog.open) dialog.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }

  // A tap on the dimmed backdrop lands on the dialog itself.
  function backdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) onclose();
  }
</script>

<svelte:window onpopstate={onclose} />

<!-- Escape closes through oncancel; the backdrop tap is its touch twin. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog aria-labelledby={id} {@attach show} onclick={backdrop} oncancel={(event) => { event.preventDefault(); onclose(); }}>
  <div class="body">
    <header>
      <h2 {id}>{title}</h2>
      <button type="button" aria-label={closeLabel} onclick={onclose}><Icon name="close" /></button>
    </header>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: 560px;
    max-height: 94%;
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-radius: 28px 28px 0 0;
    background: var(--kl-sheet-bg);
    color: var(--kl-on-surface);
    overflow-y: auto;
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.4);
  }
  .body {
    padding: 12px calc(env(safe-area-inset-right) + 18px) calc(env(safe-area-inset-bottom) + 22px)
      calc(env(safe-area-inset-left) + 18px);
  }
  /* Android's grab handle, drawn only: the × and the backdrop close the sheet. */
  .body::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    margin: 0 auto 8px;
    border-radius: 2px;
    background: var(--kl-on-surface-variant);
    opacity: 0.4;
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.25rem;
  }
  header button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 999px;
    background: var(--kl-icon-button-bg);
    color: var(--kl-icon-button-tint);
  }
</style>
