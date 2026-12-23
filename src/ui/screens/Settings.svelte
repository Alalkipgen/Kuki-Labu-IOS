<script lang="ts">
  // Local reading preferences: the reader gets the same saved values on its next opening.
  import { acceptsTextSizeInput, lineSpacing, parseTextSize } from '../../domain/readingFormat.ts';
  import type { ReaderTypography } from '../../models/readingTypography.ts';
  import type { ReaderVisibility, ReaderVisibilityKey } from '../../models/readerVisibility.ts';
  import { formatString, strings } from '../../strings.gen.ts';

  let { readTypography, saveTextSize, saveLineSpacing, readVisibility, saveVisibility, canKeepScreenOn }: { readTypography: () => Promise<ReaderTypography>;
    saveTextSize: (size: number) => Promise<void>; saveLineSpacing: (step: number) => Promise<void>;
    readVisibility: () => Promise<ReaderVisibility>; saveVisibility: (key: ReaderVisibilityKey, value: boolean) => Promise<void>; canKeepScreenOn: boolean } = $props();
  const spacings = [1.3, 1.5, 1.8];
  let size = $state(16), spacing = $state(1), busy = $state(false), loading = $state(true), failed = $state(false);
  let typed = $state('');
  let visibility = $state<ReaderVisibility>({ show_solfa: true, repeat_chorus_full: true, keep_screen_on: true });
  let visibilityLoading = $state(true), visibilityBusy = $state(false);
  const switches: { key: ReaderVisibilityKey; label: string }[] = [
    ...(canKeepScreenOn ? [{ key: 'keep_screen_on' as const, label: strings.settings_keep_screen_on }] : []),
    { key: 'show_solfa', label: strings.settings_show_solfa }, { key: 'repeat_chorus_full', label: strings.settings_full_chorus },
  ];
  const typedSize = $derived(parseTextSize(typed, 10, 40));
  const sizeLabel = () => formatString('settings_text_size_value', size);
  const customLabel = () => formatString('settings_custom_size_label', 10, 40);
  const spacingLabel = (step: number) => formatString('settings_line_spacing_value', lineSpacing(spacings[step]!));
  $effect(() => {
    let active = true;
    void readTypography().then((value) => { if (active) { size = value.size; spacing = spacings.indexOf(value.lineHeight); loading = false; } });
    void readVisibility().then((value) => { if (active) { visibility = value; visibilityLoading = false; } })
      .catch(() => { if (active) { failed = true; } });
    return () => { active = false; };
  });
  async function setVisibility(key: ReaderVisibilityKey, value: boolean): Promise<void> {
    if (visibilityBusy || visibilityLoading) return;
    visibilityBusy = true;
    try { await saveVisibility(key, value); visibility[key] = value; failed = false; } catch { failed = true; } finally { visibilityBusy = false; }
  }
  async function sizeTo(next: number): Promise<void> {
    if (busy || loading || !Number.isInteger(next)) return;
    const value = Math.max(10, Math.min(40, next)); busy = true;
    try { await saveTextSize(value); size = value; failed = false; } catch { failed = true; } finally { busy = false; }
  }
  async function spacingTo(next: number): Promise<void> {
    if (busy || loading) return;
    busy = true;
    try { await saveLineSpacing(next); spacing = next; failed = false; } catch { failed = true; } finally { busy = false; }
  }
</script>

<div class="settings">
  <h1>{strings.settings_title}</h1>
  <section>
    <h2>{strings.settings_text_spacing}</h2>
    {#if failed}<p role="alert">{strings.web_settings_save_failed}</p>{/if}
    <label for="reader-size">{strings.settings_text_size}: {sizeLabel()}</label>
    <div class="size-control">
      <button type="button" aria-label={strings.reader_text_smaller} disabled={loading || busy || size <= 10} onclick={() => sizeTo(size - 1)}>−</button>
      <input id="reader-size" type="range" min="10" max="40" step="1" value={size} disabled={loading || busy}
        onchange={(event) => sizeTo(Number(event.currentTarget.value))} />
      <button type="button" aria-label={strings.reader_text_larger} disabled={loading || busy || size >= 40} onclick={() => sizeTo(size + 1)}>+</button>
    </div>
    <form onsubmit={(event) => { event.preventDefault(); if (typedSize !== null) void sizeTo(typedSize); }}>
      <label for="custom-size">{customLabel()}</label>
      <input id="custom-size" type="text" inputmode="numeric" value={typed} disabled={loading || busy}
        oninput={(event) => { const next = event.currentTarget.value; if (acceptsTextSizeInput(next)) typed = next; else event.currentTarget.value = typed; }} />
      <button type="submit" disabled={loading || busy || typedSize === null}>{strings.settings_apply}</button>
    </form>
    <fieldset>
      <legend>{strings.settings_line_spacing}</legend>
      {#each spacings as _value, index}
        <button type="button" aria-pressed={spacing === index} disabled={loading || busy} onclick={() => spacingTo(index)}>{spacingLabel(index)}</button>
      {/each}
    </fieldset>
  </section>
  <section>
    <h2>{strings.settings_show_hide}</h2>
    <h3>{strings.settings_show_hide_lyrics_page}</h3>
    {#each switches as item (item.key)}
      <label class="switch"><span>{item.label}</span><input type="checkbox" checked={visibility[item.key]}
        disabled={visibilityLoading || visibilityBusy} onchange={(event) => {
          const next = event.currentTarget.checked; event.currentTarget.checked = visibility[item.key]; void setVisibility(item.key, next);
        }} /></label>
    {/each}
  </section>
</div>

<style>
  .settings { padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) 88px calc(env(safe-area-inset-left) + 16px); }
  h1 { margin: 0 0 20px; font-size: 28px; }
  h2 { font-size: 18px; }
  section { padding: 16px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--kl-card-bg); }
  section + section { margin-top: 16px; }
  h3 { color: var(--kl-on-surface-variant); font-size: 14px; }
  .switch { display: flex; align-items: center; justify-content: space-between; min-height: 48px; }
  .switch input { width: 24px; height: 24px; accent-color: var(--kl-accent); }
  .size-control { display: flex; align-items: center; }
  input[type=range] { flex: 1; min-width: 0; accent-color: var(--kl-accent); }
  input[type=text] { width: 4em; min-height: 44px; font: inherit; }
  form { display: flex; align-items: center; gap: 8px; }
  button { min-width: 44px; min-height: 44px; border: 0; border-radius: var(--kl-radius-badge); background: transparent; color: var(--kl-accent); font: inherit; }
  button[aria-pressed='true'] { background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  button:disabled { opacity: .45; }
  fieldset { border: 0; padding: 12px 0 0; margin: 0; }
  p { color: var(--kl-on-surface); }
</style>
