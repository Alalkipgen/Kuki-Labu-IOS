<script lang="ts">
  // Local reading preferences: the reader gets the same saved values on its next opening.
  import { DELAY_OPTIONS_SEC, DURATION_STEP_SEC, formatDuration, snapDurationSec } from '../../domain/autoScrollMath.ts';
  import type { ReaderLocalSettings, ReaderLocalKey } from '../../models/readerLocalSettings.ts';
  import { acceptsTextSizeInput, lineSpacing, parseTextSize } from '../../domain/readingFormat.ts';
  import type { ReaderTypography } from '../../models/readingTypography.ts';
  import type { ReaderVisibility, ReaderVisibilityKey } from '../../models/readerVisibility.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import type { Decoded } from '../../domain/backup.ts';
  import type { BackupContents, RestoreCounts } from '../../models/backup.ts';
  import Sheet from '../components/Sheet.svelte';
  import Icon from '../components/Icon.svelte';
  import Segmented from '../components/Segmented.svelte';
  import SettingRow from '../components/SettingRow.svelte';
  import Toggle from '../components/Toggle.svelte';
  import About from './About.svelte';
  import HymnUpdates from '../components/HymnUpdates.svelte';
  import type { HymnUpdateAdapter } from '../../models/hymnUpdateAdapter.ts';
  import { backupReminder } from '../../state/backupReminder.svelte.ts';
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { CUSTOMIZER_PATH, STUDIO_PATH } from '../../state/routes.ts';
  import { hasThemeCustomizations, type UiVariantOverrides } from '../../domain/uiVariants.ts';
  import type { SymbolName } from '../../theme/icons.ts';
  import { homeCardWriter, type HomeCardKey, type HomeCardPatch } from '../../state/homeCards.ts';
  import { styleName } from '../../models/uiStyles.ts';
  import { styleLabel } from '../components/styleLabels.ts';
  import { FONT_PRESETS, type FontPreset } from '../../models/fonts.ts';
  import { APP_TEXT_SCALES } from '../../models/settings.ts';
  import { fonts } from '../../state/font.svelte.ts';

  let { patchLook, saveAppTextScale, hymnUpdates, storageEstimate, prepareBackup, saveBackup, inspectBackup, applyBackup, readLocalSettings, saveLocalSetting, readTypography, saveTextSize, saveLineSpacing, readVisibility, saveVisibility, canKeepScreenOn }: { patchLook: (patch: UiVariantOverrides) => Promise<void>; saveAppTextScale: (percent: number) => Promise<void>; hymnUpdates: HymnUpdateAdapter; storageEstimate: () => Promise<number | null>; prepareBackup: () => Promise<string>; saveBackup: (text: string) => Promise<boolean>; inspectBackup: (file: File) => Promise<Decoded | { kind: 'unreadable' }>; applyBackup: (contents: BackupContents) => Promise<RestoreCounts>; readLocalSettings: () => Promise<ReaderLocalSettings>; saveLocalSetting: (key: ReaderLocalKey, value: number | string) => Promise<void>; readTypography: () => Promise<ReaderTypography>;
    saveTextSize: (size: number) => Promise<void>; saveLineSpacing: (step: number) => Promise<void>;
    readVisibility: () => Promise<ReaderVisibility>; saveVisibility: (key: ReaderVisibilityKey, value: boolean) => Promise<void>; canKeepScreenOn: boolean } = $props();
  let about = $state(false);
  // The open row sheet (Android's SettingsPopup): every › row opens one.
  let sheet = $state<'text' | 'size' | 'scroll' | 'show' | null>(null);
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
  // Android's Show & hide: the lyrics page's switches, then Home's two cards (stored with the look).
  const switches: { key: ReaderVisibilityKey; label: string; icon: SymbolName }[] = $derived([
    ...(canKeepScreenOn ? [{ key: 'keep_screen_on' as const, label: strings.settings_keep_screen_on, icon: 'stayCurrentPortrait' as const }] : []),
    { key: 'show_solfa', label: strings.settings_show_solfa, icon: 'musicNote' }, { key: 'show_chords', label: strings.settings_show_chords, icon: 'piano' },
    { key: 'repeat_chorus_full', label: strings.settings_full_chorus, icon: 'repeat' },
  ]);
  const homeSwitches: { key: HomeCardKey; label: string; icon: SymbolName }[] = [
    { key: 'showHymnOfDay', label: strings.settings_show_hymn_of_day, icon: 'today' },
    { key: 'showContinueCard', label: strings.settings_show_continue_card, icon: 'history' },
  ];
  // A switch shows the last choice at once; it follows the stored look again once its writes are
  // done. No busy lock: a quick second toggle is queued and saved too, never dropped.
  let homeShown = $state<HomeCardPatch>({});
  const setHome = homeCardWriter((change) => patchLook(change), (key, ok, idle) => {
    failed = !ok;
    if (idle || !ok) { const rest = { ...homeShown }; delete rest[key]; homeShown = rest; }
  });
  // App text size (W-148): Android's five steps; each tile's "Aa" keeps its own step's size.
  const GLYPHS = [15, 18, 21, 25, 29];
  const scaleLabel = (percent: number) => formatString('settings_app_text_size_value', percent);
  let scaleBusy = $state(false);
  async function scaleTo(percent: number): Promise<void> {
    if (scaleBusy) return;
    scaleBusy = true;
    try { await saveAppTextScale(percent); failed = false; } catch { failed = true; } finally { scaleBusy = false; }
  }
  const typedSize = $derived(parseTextSize(typed, 10, 40));
  const sizeLabel = () => formatString('settings_text_size_value', size);
  const customLabel = () => formatString('settings_custom_size_label', 10, 40);
  const spacingLabel = (step: number) => formatString('settings_line_spacing_value', lineSpacing(spacings[step]!));
  const textValue = () => formatString('settings_text_spacing_value', size, spacingLabel(Math.max(0, spacing)));
  const scrollValue = () => local.delay ? formatString('settings_autoscroll_value_delay', formatDuration(local.duration), local.delay) : formatString('settings_autoscroll_value_no_delay', formatDuration(local.duration));
  const sheetTitle = () => sheet === 'text' ? strings.settings_text_spacing : sheet === 'size' ? strings.settings_app_text_size : sheet === 'scroll' ? strings.settings_autoscroll : strings.settings_show_hide;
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
  {#if failed}<p role="alert">{strings.web_settings_save_failed}</p>{/if}
  <h2>{strings.settings_group_appearance}</h2>
  <ul class="rows panel">
    <li><SettingRow icon="palette" title={strings.settings_theme} value={styleLabel(styleName(look.style))} onclick={() => router.open(STUDIO_PATH)} /></li>
    <li><SettingRow icon="tune" title={strings.settings_customize_theme} value={hasThemeCustomizations(look.overrides) ? strings.settings_custom_badge : ''} pill onclick={() => router.open(CUSTOMIZER_PATH)} /></li>
    <li><SettingRow title={strings.settings_font} value={fontLabel(fonts.preset)} onclick={() => { showFonts = true; }}>{strings.web_glyph_aa}</SettingRow></li>
  </ul>
  <h2>{strings.settings_group_reading}</h2>
  <ul class="rows panel">
    <li><SettingRow icon="formatLineSpacing" title={strings.settings_text_spacing} value={loading ? '' : textValue()} onclick={() => { sheet = 'text'; }} /></li>
    <li><SettingRow icon="formatSize" title={strings.settings_app_text_size} value={scaleLabel(look.textScale)} onclick={() => { sheet = 'size'; }} /></li>
    <li><SettingRow icon="schedule" title={strings.settings_autoscroll} value={localLoading ? '' : scrollValue()} onclick={() => { sheet = 'scroll'; }} /></li>
    <li><SettingRow icon="visibility" title={strings.settings_show_hide} onclick={() => { sheet = 'show'; }} /></li>
  </ul>
  <h2>{strings.settings_group_backup}</h2>
  <ul class="rows panel">
    <li><SettingRow icon="downloadFilled" title={strings.settings_backup_save} disabled={backupBusy} onclick={prepare} /></li>
    <li><SettingRow icon="uploadFilled" title={strings.settings_backup_restore} disabled={backupBusy} accept=".json,.txt,application/json,text/plain" onfile={choose} /></li>
    <li><Toggle icon="settingsBackupRestore" label={strings.web_backup_reminder_enabled} checked={backupReminder.enabled} disabled={!backupReminder.ready || backupReminder.busy} onchange={(next) => backupReminder.setEnabled(next)} /></li>
  </ul>
  {#if backupReminder.due}<p class="note">{strings.web_backup_reminder_body}</p>{/if}
  {#if backupReminder.failed}<p class="note" role="alert">{strings.web_settings_save_failed}</p>{/if}
  {#if backupMessage}<p class="note" role={backupError ? 'alert' : 'status'}>{backupMessage}</p>{/if}
  <h2>{strings.settings_group_app}</h2>
  <ul class="rows panel">
    <li><SettingRow icon="libraryMusic" title={strings.hymns_title} onclick={() => { showHymnUpdates = true; }} /></li>
    <li><SettingRow icon="info" title={strings.settings_about} onclick={() => { about = true; }} /></li>
  </ul>
</div>

{#if sheet}
  <Sheet title={sheetTitle()} closeLabel={strings.settings_close} onclose={() => { sheet = null; }}>
    <div class="sheet">
    {#if sheet === 'text'}
      <div class="preview panel">
        <h3>{strings.settings_preview}</h3>
        <p style:font-size="{size}px" style:line-height={spacings[Math.max(0, spacing)]}>{strings.settings_preview_text}</p>
      </div>
      <div class="label"><label for="reader-size">{strings.settings_text_size}</label><span class="badge">{sizeLabel()}</span></div>
      <div class="stepper">
        <button type="button" class="round" aria-label={strings.reader_text_smaller} disabled={loading || busy || size <= 10} onclick={() => sizeTo(size - 1)}><Icon name="remove" /></button>
        <span class="glyph" aria-hidden="true">{strings.web_glyph_a}</span>
        <input id="reader-size" class="slider" type="range" min="10" max="40" step="1" value={size} disabled={loading || busy} onchange={(event) => sizeTo(Number(event.currentTarget.value))} />
        <span class="glyph big" aria-hidden="true">{strings.web_glyph_a}</span>
        <button type="button" class="round" aria-label={strings.reader_text_larger} disabled={loading || busy || size >= 40} onclick={() => sizeTo(size + 1)}><Icon name="add" /></button>
      </div>
      <form class="custom" onsubmit={(event) => { event.preventDefault(); if (typedSize !== null) void sizeTo(typedSize); }}>
        <label for="custom-size">{customLabel()}</label>
        <input id="custom-size" type="text" inputmode="numeric" value={typed} disabled={loading || busy}
          oninput={(event) => { const next = event.currentTarget.value; if (acceptsTextSizeInput(next)) typed = next; else event.currentTarget.value = typed; }} />
        <button type="submit" class="pill" disabled={loading || busy || typedSize === null}>{strings.settings_apply}</button>
      </form>
      <h3>{strings.settings_line_spacing}</h3>
      <Segmented label={strings.settings_line_spacing} options={[0, 1, 2]} selected={spacing} text={spacingLabel} disabled={loading || busy} onselect={spacingTo} />
    {:else if sheet === 'size'}
      <div class="sizes" role="radiogroup" aria-label={strings.settings_app_text_size}>
        {#each APP_TEXT_SCALES as percent, index (percent)}
          <button type="button" role="radio" aria-checked={look.textScale === percent} disabled={scaleBusy} onclick={() => scaleTo(percent)}>
            <span aria-hidden="true" style:font-size="{GLYPHS[index]}px">{strings.web_glyph_aa}</span>{scaleLabel(percent)}
          </button>
        {/each}
      </div>
    {:else if sheet === 'scroll'}
      <h3>{strings.settings_default_duration}</h3>
      <div class="duration">
        <button type="button" class="round" aria-label={strings.settings_duration_less} disabled={localLoading || localBusy || local.duration <= 30} onclick={() => setLocal('duration', snapDurationSec(local.duration - DURATION_STEP_SEC))}><Icon name="remove" /></button>
        <b>{formatDuration(local.duration)}</b>
        <button type="button" class="round" aria-label={strings.settings_duration_more} disabled={localLoading || localBusy || local.duration >= 600} onclick={() => setLocal('duration', snapDurationSec(local.duration + DURATION_STEP_SEC))}><Icon name="add" /></button>
      </div>
      <input class="slider" type="range" min="30" max="600" step="10" aria-label={strings.settings_default_duration} aria-valuetext={formatDuration(local.duration)} value={local.duration} disabled={localLoading || localBusy} onchange={(event) => setLocal('duration', snapDurationSec(Number(event.currentTarget.value)))} />
      <div class="ends" aria-hidden="true"><span>{formatDuration(30)}</span><span>{formatDuration(600)}</span></div>
      <p class="caption">{strings.settings_duration_caption}</p>
      <h3>{strings.settings_autoscroll_delay}</h3>
      <Segmented label={strings.settings_autoscroll_delay} options={DELAY_OPTIONS_SEC} selected={local.delay} text={delayLabel} disabled={localLoading || localBusy} onselect={(value) => setLocal('delay', value)} />
      <p class="caption">{strings.settings_delay_caption}</p>
      <Toggle label={strings.settings_setlist_auto_advance} checked={visibility.setlist_auto_advance} disabled={visibilityLoading || visibilityBusy} onchange={(next) => setVisibility('setlist_auto_advance', next)} />
      <p class="caption">{strings.settings_setlist_auto_advance_caption}</p>
    {:else if sheet === 'show'}
      <h3>{strings.settings_show_hide_lyrics_page}</h3>
      <div class="panel toggles">
        {#each switches as item (item.key)}
          <Toggle icon={item.icon} label={item.label} checked={visibility[item.key]} disabled={visibilityLoading || visibilityBusy} onchange={(next) => setVisibility(item.key, next)} />
        {/each}
      </div>
      <h3>{strings.settings_show_hide_home}</h3>
      <div class="panel toggles">
        {#each homeSwitches as item (item.key)}
          <Toggle icon={item.icon} label={item.label} checked={homeShown[item.key] ?? look.overrides[item.key] === true} disabled={!look.ready} onchange={(next) => { homeShown = { ...homeShown, [item.key]: next }; void setHome(item.key, next); }} />
        {/each}
      </div>
    {/if}
    </div>
  </Sheet>
{/if}
{#if showFonts}
  <Sheet title={fontSheetTitle()} closeLabel={strings.settings_close} onclose={() => { showFonts = false; }}>
    {#if fontStatus()}<p role={fonts.failed ? 'alert' : 'status'}>{fontStatus()}</p>{/if}
    <fieldset class="fonts rows panel" aria-label={fontSheetTitle()}>
      {#each FONT_PRESETS as preset (preset)}
        <label><span>{fontLabel(preset)}</span><input type="radio" name="font" value={preset}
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
    <button type="button" class="pill wide" disabled={backupBusy} onclick={save}>{strings.settings_backup_save}</button>
  </Sheet>
{/if}
{#if incoming}
  <Sheet title={strings.backup_restore_title} closeLabel={strings.settings_close} onclose={() => { incoming = null; }}>
    <p>{restoreBody(incoming)}</p>
    <button type="button" class="pill wide" disabled={backupBusy} onclick={restore}>{strings.backup_restore_action}</button>
  </Sheet>
{/if}

<style>
  .settings { padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 14px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 14px); }
  h1 { margin: 0 0 4px 4px; font-size: 1.75rem; }
  /* Android's GroupLabel: spaced capitals, muted, over each card. */
  h2 { margin: 24px 8px 10px; color: var(--kl-on-surface-variant); font-size: 0.75rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; }
  .rows > li + li { background-position: 68px 0; background-size: calc(100% - 82px) 1px; }
  .note { margin: 10px 8px 0; color: var(--kl-on-surface-variant); }
  .sheet { padding-top: 8px; }
  .sheet h3 { margin: 20px 4px 8px; color: var(--kl-on-surface-variant); font-size: 0.8125rem; font-weight: 600; }
  .sheet .preview h3 { margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.1em; font-size: 0.6875rem; }
  .preview { padding: 14px 18px 16px; }
  .preview p { margin: 0; white-space: pre-line; color: var(--kl-on-surface); }
  .label { display: flex; align-items: center; justify-content: space-between; margin: 20px 4px 8px; }
  .label label { color: var(--kl-on-surface-variant); font-size: 0.8125rem; font-weight: 600; }
  .badge { padding: 6px 12px; border-radius: 999px; background: var(--kl-accent-soft); color: var(--kl-accent); font-weight: 600; font-variant-numeric: tabular-nums; }
  .stepper, .duration { display: flex; align-items: center; gap: 10px; }
  .duration { justify-content: space-between; padding: 0 18px; }
  .duration b { font-size: 2.5rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .glyph { color: var(--kl-accent); font-size: 0.9375rem; font-weight: 600; }
  .glyph.big { font-size: 1.625rem; }
  .round { display: flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 1px solid var(--kl-hairline); border-radius: 50%; background: var(--kl-surface); color: var(--kl-accent); }
  .round:disabled, .pill:disabled { opacity: 0.45; }
  .ends { display: flex; justify-content: space-between; margin: 0 2px; color: var(--kl-on-surface-variant); font-size: 0.75rem; }
  .caption { margin: 10px 4px 0; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .custom { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
  .custom label { flex: 1; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .custom input { width: 4.5em; min-height: 44px; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--kl-hairline); border-radius: var(--kl-radius-field); background: var(--kl-surface); color: var(--kl-on-surface); font: inherit; font-size: max(16px, 1rem); }
  .pill { min-width: 44px; min-height: 44px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--kl-accent); color: var(--kl-on-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  .pill.wide { width: 100%; margin-top: 16px; }
  .toggles { overflow: hidden; }
  .sizes { display: flex; gap: 8px; margin-top: 12px; }
  .sizes button { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; min-height: 88px; padding: 10px 2px; border: 1px solid var(--kl-hairline); border-radius: min(var(--kl-radius-card), 16px); background: var(--kl-card-bg); color: var(--kl-on-surface); font: inherit; font-size: min(0.8125rem, 14px); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; touch-action: manipulation; }
  .sizes button[aria-checked='true'] { padding: 9px 1px; border: 2px solid var(--kl-accent); background: var(--kl-chorus-bg); color: var(--kl-accent); }
  .sizes span { color: var(--kl-accent); font-weight: 600; line-height: 1; }
  .fonts { margin: 12px 0 0; padding: 0; }
  .fonts label { display: flex; align-items: center; justify-content: space-between; min-height: 52px; padding: 0 16px; }
  .fonts input { width: 22px; height: 22px; margin: 0; accent-color: var(--kl-accent); }
  p { color: var(--kl-on-surface); }
</style>
