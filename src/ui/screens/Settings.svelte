<script lang="ts">
  // Local reading preferences: the reader gets the same saved values on its next opening.
  import { DELAY_OPTIONS_SEC, DURATION_STEP_SEC, formatDuration, snapDurationSec } from '../../domain/autoScrollMath.ts';
  import { READER_LAYOUTS, type ReaderLocalSettings, type ReaderLocalKey } from '../../models/readerLocalSettings.ts';
  import { acceptsTextSizeInput, lineSpacing, parseTextSize } from '../../domain/readingFormat.ts';
  import type { ReaderTypography } from '../../models/readingTypography.ts';
  import type { ReaderVisibility, ReaderVisibilityKey } from '../../models/readerVisibility.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import type { Decoded } from '../../domain/backup.ts';
  import type { BackupContents, RestoreCounts } from '../../models/backup.ts';
  import Sheet from '../components/Sheet.svelte';
  import About from './About.svelte';
  import HymnUpdates from '../components/HymnUpdates.svelte';
  import type { HymnUpdateAdapter } from '../../models/hymnUpdateAdapter.ts';
  import { backupReminder } from '../../state/backupReminder.svelte.ts';
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { STUDIO_PATH } from '../../state/routes.ts';
  import { styleName } from '../../models/uiStyles.ts';
  import { styleLabel } from '../components/styleLabels.ts';
  import { FONT_PRESETS, type FontPreset } from '../../models/fonts.ts';
  import { fonts } from '../../state/font.svelte.ts';

  let { hymnUpdates, storageEstimate, prepareBackup, saveBackup, inspectBackup, applyBackup, readLocalSettings, saveLocalSetting, readTypography, saveTextSize, saveLineSpacing, readVisibility, saveVisibility, canKeepScreenOn }: { hymnUpdates: HymnUpdateAdapter; storageEstimate: () => Promise<number | null>; prepareBackup: () => Promise<string>; saveBackup: (text: string) => Promise<boolean>; inspectBackup: (file: File) => Promise<Decoded | { kind: 'unreadable' }>; applyBackup: (contents: BackupContents) => Promise<RestoreCounts>; readLocalSettings: () => Promise<ReaderLocalSettings>; saveLocalSetting: (key: ReaderLocalKey, value: number | string) => Promise<void>; readTypography: () => Promise<ReaderTypography>;
    saveTextSize: (size: number) => Promise<void>; saveLineSpacing: (step: number) => Promise<void>;
    readVisibility: () => Promise<ReaderVisibility>; saveVisibility: (key: ReaderVisibilityKey, value: boolean) => Promise<void>; canKeepScreenOn: boolean } = $props();
  let about = $state(false);
  let showFonts = $state(false);
  const fontLabel = (preset: FontPreset) => strings[`web_font_${preset.toLowerCase() as Lowercase<FontPreset>}`];
  const fontSheetTitle = () => strings.settings_font;
  const fontStatus = () => fonts.pending ? formatString('web_font_downloading', fonts.done) : fonts.failed ? strings.web_font_failed : '';
  async function chooseFont(preset: FontPreset): Promise<void> {
    if (await fonts.pick(preset)) showFonts = false;
  }
  let showHymnUpdates = $state(false);
  let prepared = $state<string | null>(null), incoming = $state.raw<BackupContents | null>(null);
  let backupBusy = $state(false), backupMessage = $state(''), backupError = $state(false);
  function describe(counts: RestoreCounts): string {
    return [counts.favourites && formatPlural('backup_favourites', counts.favourites), counts.collections && formatPlural('backup_collections', counts.collections),
      counts.history && formatPlural('backup_history', counts.history), counts.setlists && formatPlural('backup_setlists', counts.setlists),
      counts.chords && formatPlural('backup_chords', counts.chords)].filter(Boolean).join(', ');
  }
  function countsOf(value: BackupContents): RestoreCounts {
    return { favourites: value.favourites.length, collections: value.collections.length, history: value.history.length,
      setlists: value.setlists.length, chords: value.chords.length, settings: value.settings.size };
  }
  const held = (value: BackupContents) => [describe(countsOf(value)), value.settings.size ? strings.backup_holds_settings : ''].filter(Boolean).join(', ');
  const restored = (value: string) => formatString('backup_restored', value);
  const restoreBody = (value: BackupContents) => formatString(value.settings.size ? 'backup_restore_body_settings' : 'backup_restore_body', held(value));
  async function prepare(): Promise<void> {
    if (backupBusy) return; backupBusy = true; backupMessage = ''; backupError = false;
    try { prepared = await prepareBackup(); } catch { backupMessage = strings.backup_save_failed; backupError = true; }
    finally { backupBusy = false; }
  }
  async function save(): Promise<void> {
    if (prepared === null || backupBusy) return; backupBusy = true;
    try { const saved = await saveBackup(prepared); prepared = null; if (saved) backupMessage = strings.backup_saved; }
    catch { backupMessage = strings.backup_save_failed; backupError = true; } finally { backupBusy = false; }
  }
  async function choose(file: File): Promise<void> {
    if (backupBusy) return; backupBusy = true; backupMessage = ''; backupError = false;
    try {
      const result = await inspectBackup(file);
      if (result.kind === 'ok') incoming = result.contents;
      else { backupError = true; backupMessage = result.kind === 'tooLarge' ? strings.backup_too_large : result.kind === 'tooNew' ? strings.backup_too_new : result.kind === 'unreadable' ? strings.backup_unreadable : strings.backup_not_a_backup; }
    } catch { backupError = true; backupMessage = strings.backup_unreadable; } finally { backupBusy = false; }
  }
  async function restore(): Promise<void> {
    if (!incoming || backupBusy) return; backupBusy = true;
    let counts: RestoreCounts;
    try { counts = await applyBackup(incoming); }
    catch { backupMessage = strings.backup_restore_failed; backupError = true; backupBusy = false; return; }
    incoming = null; const summary = describe(counts);
    backupMessage = summary ? restored(summary) : counts.settings ? strings.backup_restored_settings : strings.backup_restored_nothing;
    backupError = false;
    try {
      local = await readLocalSettings(); const typography = await readTypography(); size = typography.size; spacing = spacings.indexOf(typography.lineHeight);
      visibility = await readVisibility();
    } catch { failed = true; } finally { backupBusy = false; }
  }
  const layouts = [strings.web_layout_carded, strings.web_layout_book_page, strings.web_layout_centered, strings.web_layout_spotify_full, strings.web_layout_apple_glow, strings.web_layout_split_cards, strings.web_layout_minimal_zen, strings.web_layout_editorial_drop, strings.web_layout_stage_pro, strings.web_layout_manuscript];
  const backgrounds = [strings.background_auto, strings.background_sky, strings.background_lavender, strings.background_cream, strings.background_mint, strings.background_night];
  let local = $state<ReaderLocalSettings>({ duration: 150, delay: 0, background: 0, layout: 'CARDED' });
  let localLoading = $state(true), localBusy = $state(false);
  async function setLocal(key: ReaderLocalKey, value: number | string): Promise<void> {
    if (localBusy || localLoading) return;
    localBusy = true;
    try { await saveLocalSetting(key, value); local = { ...local, [key]: value }; failed = false; }
    catch { failed = true; } finally { localBusy = false; }
  }
  const delayLabel = (value: number) => value === 0 ? strings.settings_delay_none : formatString('settings_delay_seconds', value);
  const spacings = [1.3, 1.5, 1.8];
  let size = $state(16), spacing = $state(1), busy = $state(false), loading = $state(true), failed = $state(false);
  let typed = $state('');
  let visibility = $state<ReaderVisibility>({ show_solfa: true, show_chords: true, repeat_chorus_full: true, keep_screen_on: true, setlist_auto_advance: false });
  let visibilityLoading = $state(true), visibilityBusy = $state(false);
  const switches: { key: ReaderVisibilityKey; label: string }[] = $derived([
    ...(canKeepScreenOn ? [{ key: 'keep_screen_on' as const, label: strings.settings_keep_screen_on }] : []),
    { key: 'show_solfa', label: strings.settings_show_solfa }, { key: 'show_chords', label: strings.settings_show_chords },
    { key: 'repeat_chorus_full', label: strings.settings_full_chorus },
  ]);
  const typedSize = $derived(parseTextSize(typed, 10, 40));
  const sizeLabel = () => formatString('settings_text_size_value', size);
  const customLabel = () => formatString('settings_custom_size_label', 10, 40);
  const spacingLabel = (step: number) => formatString('settings_line_spacing_value', lineSpacing(spacings[step]!));
  $effect(() => {
    // Picking a style can reset the reader layout, so read the settings again.
    void look.style;
    let active = true;
    void readLocalSettings().then((value) => { if (active) { local = value; localLoading = false; } }).catch(() => { if (active) failed = true; });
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
    <h2>{strings.settings_group_appearance}</h2>
    <button type="button" class="row" onclick={() => router.open(STUDIO_PATH)}><span>{strings.settings_theme}</span><span>{styleLabel(styleName(look.style))}</span></button>
    <button type="button" class="row" onclick={() => { showFonts = true; }}><span>{strings.settings_font}</span><span>{fontLabel(fonts.preset)}</span></button>
  </section>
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
    <h2>{strings.settings_autoscroll}</h2>
    <p>{strings.settings_duration_caption}</p>
    <div class="duration">
      <span>{strings.settings_default_duration} <b>{formatDuration(local.duration)}</b></span>
      <button type="button" aria-label={strings.settings_duration_less} disabled={localLoading || localBusy || local.duration <= 30} onclick={() => setLocal('duration', snapDurationSec(local.duration - DURATION_STEP_SEC))}>−</button>
      <button type="button" aria-label={strings.settings_duration_more} disabled={localLoading || localBusy || local.duration >= 600} onclick={() => setLocal('duration', snapDurationSec(local.duration + DURATION_STEP_SEC))}>+</button>
    </div>
    <label for="scroll-delay">{strings.settings_autoscroll_delay}</label>
    <select id="scroll-delay" value={local.delay} disabled={localLoading || localBusy} onchange={(event) => { const value = Number(event.currentTarget.value); event.currentTarget.value = String(local.delay); void setLocal('delay', value); }}>
      {#if !DELAY_OPTIONS_SEC.includes(local.delay)}<option value={local.delay}>{delayLabel(local.delay)}</option>{/if}
      {#each DELAY_OPTIONS_SEC as value}<option {value}>{delayLabel(value)}</option>{/each}
    </select>
    <p>{strings.settings_delay_caption}</p>
    <label class="switch"><span>{strings.settings_setlist_auto_advance}</span><input type="checkbox" checked={visibility.setlist_auto_advance}
      disabled={visibilityLoading || visibilityBusy} onchange={(event) => { const next = event.currentTarget.checked; event.currentTarget.checked = visibility.setlist_auto_advance; void setVisibility('setlist_auto_advance', next); }} /></label>
    <p>{strings.settings_setlist_auto_advance_caption}</p>
  </section>
  <section>
    <h2>{strings.reader_look}</h2>
    <label for="reader-layout">{strings.web_reader_layout}</label>
    <select id="reader-layout" value={local.layout} disabled={localLoading || localBusy} onchange={(event) => { const value = event.currentTarget.value; event.currentTarget.value = local.layout; void setLocal('layout', value); }}>
      {#each READER_LAYOUTS as value, index}<option {value}>{layouts[index]}</option>{/each}
    </select>
    <label for="reader-background">{strings.reader_look_background}</label>
    <select id="reader-background" value={local.background} disabled={localLoading || localBusy} onchange={(event) => { const value = Number(event.currentTarget.value); event.currentTarget.value = String(local.background); void setLocal('background', value); }}>
      {#each backgrounds as label, value}<option {value}>{label}</option>{/each}
    </select>
  </section>
  <section>
    <button type="button" onclick={() => { showHymnUpdates = true; }}>{strings.hymns_title}</button>
    {#if backupReminder.due}<p>{strings.web_backup_reminder_body}</p>{/if}
    <label class="switch"><span>{strings.web_backup_reminder_enabled}</span><input type="checkbox" checked={backupReminder.enabled} disabled={!backupReminder.ready || backupReminder.busy} onchange={(event) => {
      const next = event.currentTarget.checked; event.currentTarget.checked = backupReminder.enabled; void backupReminder.setEnabled(next);
    }} /></label>
    {#if backupReminder.failed}<p role="alert">{strings.web_settings_save_failed}</p>{/if}
    <button type="button" disabled={backupBusy} onclick={prepare}>{strings.settings_backup_save}</button>
    <label class="backup-file">{strings.settings_backup_restore}<input type="file" accept=".json,.txt,application/json,text/plain" disabled={backupBusy} onchange={(event) => { const file = event.currentTarget.files?.item(0); event.currentTarget.value = ''; if (file) void choose(file); }} /></label>
    {#if backupMessage}<p role={backupError ? 'alert' : 'status'}>{backupMessage}</p>{/if}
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
  <section><button type="button" onclick={() => { about = true; }}>{strings.settings_about}</button></section>
</div>

{#if showFonts}
  <Sheet title={fontSheetTitle()} closeLabel={strings.settings_close} onclose={() => { showFonts = false; }}>
    {#if fontStatus()}<p role={fonts.failed ? 'alert' : 'status'}>{fontStatus()}</p>{/if}
    <fieldset class="fonts" aria-label={fontSheetTitle()}>
      {#each FONT_PRESETS as preset (preset)}
        <label class="switch"><span>{fontLabel(preset)}</span><input type="radio" name="font" value={preset}
          checked={(fonts.pending ?? fonts.preset) === preset} onchange={() => chooseFont(preset)} /></label>
      {/each}
    </fieldset>
  </Sheet>
{/if}
{#if about}<About onclose={() => { about = false; }} />{/if}
{#if showHymnUpdates}
  <HymnUpdates adapter={hymnUpdates} {storageEstimate} onclose={() => { showHymnUpdates = false; }} />
{/if}

{#if prepared !== null}
  <Sheet title={strings.settings_backup_save} closeLabel={strings.settings_close} onclose={() => { prepared = null; }}>
    <button type="button" disabled={backupBusy} onclick={save}>{strings.settings_backup_save}</button>
  </Sheet>
{/if}
{#if incoming}
  <Sheet title={strings.backup_restore_title} closeLabel={strings.settings_close} onclose={() => { incoming = null; }}>
    <p>{restoreBody(incoming)}</p>
    <button type="button" disabled={backupBusy} onclick={restore}>{strings.backup_restore_action}</button>
  </Sheet>
{/if}

<style>
  .settings { padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 16px); }
  h1 { margin: 0 0 20px; font-size: 28px; }
  h2 { font-size: 18px; }
  section { padding: 16px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--kl-card-bg); }
  section + section { margin-top: 16px; }
  h3 { color: var(--kl-on-surface-variant); font-size: 14px; }
  .backup-file { display: block; min-height: 44px; font: inherit; color: var(--kl-accent); }
  .backup-file input { display: block; font: inherit; font-size: 16px; min-height: 44px; max-width: 100%; }
  .switch { display: flex; align-items: center; justify-content: space-between; min-height: 48px; }
  .switch input { width: 24px; height: 24px; accent-color: var(--kl-accent); }
  select { touch-action: manipulation; display: block; box-sizing: border-box; width: 100%; min-height: 44px; font: inherit; font-size: 16px; }
  .duration { display: flex; align-items: center; gap: 8px; }
  .duration span { flex: 1; }
  .size-control { display: flex; align-items: center; }
  input[type=range] { flex: 1; min-width: 0; accent-color: var(--kl-accent); }
  input[type=text] { width: 4em; min-height: 44px; font: inherit; }
  form { display: flex; align-items: center; gap: 8px; }
  button { touch-action: manipulation; min-width: 44px; min-height: 44px; border: 0; border-radius: var(--kl-radius-badge); background: transparent; color: var(--kl-accent); font: inherit; }
  button[aria-pressed='true'] { background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  button:disabled { opacity: .45; }
  .row { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 12px; padding: 0; text-align: start; color: var(--kl-on-surface); }
  .row span + span { color: var(--kl-on-surface-variant); }
  fieldset { border: 0; padding: 12px 0 0; margin: 0; }
  p { color: var(--kl-on-surface); }
</style>
