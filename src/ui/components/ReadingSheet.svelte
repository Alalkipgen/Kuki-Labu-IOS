<script lang="ts" module>
  import type { UiVariantOverrides } from '../../domain/uiVariants.ts';
  import type { PickUndo, StyleName } from '../../models/uiStyles.ts';
  import type { ReaderLocalKey } from '../../models/readerLocalSettings.ts';
  import type { ReaderVisibilityKey } from '../../models/readerVisibility.ts';
  // What the reader's Aa sheet saves; the same stores as Settings and the Theme screen.
  export interface ReadingSaves {
    saveTextSize: (size: number) => Promise<void>; saveLineSpacing: (step: number) => Promise<void>;
    saveVisibility: (key: ReaderVisibilityKey, value: boolean) => Promise<void>; saveLocalSetting: (key: ReaderLocalKey, value: number | string) => Promise<void>;
    pickLook: (style: StyleName) => Promise<PickUndo | null>; undoLook: (undo: PickUndo) => Promise<void>;
    patchLook: (patch: UiVariantOverrides) => Promise<void>;
  }
  // The four reader themes (Android's ReaderTheme): each picks a style, with its paper and ink.
  export const READER_THEMES: readonly { style: StyleName; paper: string; ink: string }[] = [
    { style: 'LIQUID_GLASS', paper: '#FFFFFF', ink: '#B8C2D6' }, { style: 'LINEAR_DARK', paper: '#1E2340', ink: '#8B93B8' },
    { style: 'KINDLE_EINK', paper: '#F5E7C8', ink: '#C9A26E' }, { style: 'IOS_AURA_PASTEL', paper: 'linear-gradient(135deg, #FBCFE8, #E9D5FF)', ink: '#C084FC' },
  ];
</script>

<script lang="ts">
  // The reader's Aa sheet (Android's ReaderSheet "Reading"): Text, Show, this hymn's Auto-scroll
  // and Look. Each choice is saved at once and the page behind follows.
  import { DELAY_OPTIONS_SEC, DURATION_STEP_SEC, formatDuration, MAX_DURATION_SEC, MIN_DURATION_SEC, snapDurationSec } from '../../domain/autoScrollMath.ts';
  import type { AutoScrollSettings } from '../../models/autoScroll.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { variantChoices } from '../../domain/uiVariants.ts';
  import Icon from './Icon.svelte';
  import LookPicker from './LookPicker.svelte';
  import LyricsSketch, { LYRICS_PICKS } from './LyricsSketch.svelte';
  import Segmented from './Segmented.svelte';
  import Sheet from './Sheet.svelte';
  import Tile from './Tile.svelte';

  interface Props {
    size: number; spacing: number; solfa: boolean; fullChorus: boolean; chordsLabel: string; scroll: AutoScrollSettings | null;
    layout: string; lyrics: Readonly<Record<string, unknown>>; background: number; theme: string | null; busy: boolean; failed: boolean; themeReset: boolean;
    onsize: (value: number) => void; onspacing: (step: number) => void; onsolfa: (value: boolean) => void; onfullchorus: (value: boolean) => void;
    oneditchords: () => void; onduration: (value: number | null) => void; ondelay: (value: number) => void; onlayout: (value: string) => void; onlyrics: (field: string, value: string) => void;
    onbackground: (value: number) => void; ontheme: (style: StyleName) => void; onundotheme: () => void; onclose: () => void;
  }
  let { size, spacing, solfa, fullChorus, chordsLabel, scroll, layout, lyrics, background, theme, busy, failed, themeReset, onsize, onspacing, onsolfa, onfullchorus, oneditchords, onduration, ondelay, onlayout, onlyrics, onbackground, ontheme, onundotheme, onclose }: Props = $props();
  // A slider shows its value while dragged and saves when let go.
  let draggedSize = $state<number | null>(null), draggedTime = $state<number | null>(null);
  const shownSize = $derived(draggedSize ?? size);
  const shownTime = $derived(draggedTime ?? scroll?.duration ?? 150);
  const sizeText = () => formatString('settings_text_size_value', shownSize);
  const spacingWords = [strings.reader_spacing_tight, strings.reader_spacing_normal, strings.reader_spacing_relaxed];
  const fasterLabel = () => formatString('reader_autoscroll_faster', DURATION_STEP_SEC);
  const slowerLabel = () => formatString('reader_autoscroll_slower', DURATION_STEP_SEC);
  const lessText = () => formatString('reader_autoscroll_step_less', DURATION_STEP_SEC);
  const moreText = () => formatString('reader_autoscroll_step_more', DURATION_STEP_SEC);
  const resetText = (seconds: number) => formatString('reader_autoscroll_reset', formatDuration(seconds));
  const delayLabel = (value: number) => value === 0 ? strings.settings_delay_none : formatString('settings_delay_seconds', value);
  const themeNames: Record<string, string> = { LIQUID_GLASS: strings.theme_light, LINEAR_DARK: strings.theme_dark, KINDLE_EINK: strings.theme_sepia, IOS_AURA_PASTEL: strings.theme_aura };
</script>

<Sheet title={strings.reader_sheet_reading} closeLabel={strings.reader_close} {onclose}>
  {#if failed}<p class="alert" role="alert">{strings.web_settings_save_failed}</p>{/if}
  <div class="head"><Icon name="formatSize" /><h3>{strings.reader_card_text}</h3><span class="value">{sizeText()}</span></div>
  <div class="stepper">
    <button type="button" class="round" aria-label={strings.reader_text_smaller} disabled={busy || size <= 10} onclick={() => onsize(size - 1)}><Icon name="remove" /></button>
    <span class="mark" aria-hidden="true">{strings.reader_text_size_mark}</span>
    <input class="slider" type="range" min="10" max="40" step="1" aria-label={strings.settings_text_size} aria-valuetext={sizeText()} value={size} disabled={busy}
      oninput={(event) => { draggedSize = Number(event.currentTarget.value); }} onchange={(event) => { draggedSize = null; onsize(Number(event.currentTarget.value)); }} />
    <span class="mark big" aria-hidden="true">{strings.reader_text_size_mark}</span>
    <button type="button" class="round" aria-label={strings.reader_text_larger} disabled={busy || size >= 40} onclick={() => onsize(size + 1)}><Icon name="add" /></button>
  </div>
  <p class="caption">{strings.settings_line_spacing}</p>
  <Segmented label={strings.settings_line_spacing} options={[0, 1, 2]} selected={spacing} text={(step) => spacingWords[step]!} disabled={busy} onselect={onspacing} />

  <hr />
  <div class="head"><Icon name="tune" /><h3>{strings.reader_card_show}</h3></div>
  <div class="chips">
    <button type="button" class="chip" aria-pressed={solfa} disabled={busy} onclick={() => onsolfa(!solfa)}>{#if solfa}<Icon name="check" />{/if}{strings.reader_chip_solfa}</button>
    <button type="button" class="chip" aria-pressed={fullChorus} disabled={busy} onclick={() => onfullchorus(!fullChorus)}>{#if fullChorus}<Icon name="check" />{/if}{strings.reader_chip_full_chorus}</button>
  </div>
  <button type="button" class="open" onclick={oneditchords}><Icon name="piano" /><span>{chordsLabel}</span><Icon name="chevronRight" /></button>

  {#if scroll}
    <hr />
    <div class="head"><Icon name="timer" /><h3>{strings.reader_autoscroll_this_hymn}</h3><span class="value">{formatDuration(shownTime)}</span></div>
    <p class="sub">{strings.reader_autoscroll_hymn_only}</p>
    <div class="stepper">
      <button type="button" class="step" aria-label={fasterLabel()} disabled={busy || scroll.duration <= MIN_DURATION_SEC} onclick={() => onduration(scroll.duration - DURATION_STEP_SEC)}>{lessText()}</button>
      <input class="slider" type="range" min={MIN_DURATION_SEC} max={MAX_DURATION_SEC} step={DURATION_STEP_SEC} aria-label={strings.reader_autoscroll_this_hymn} aria-valuetext={formatDuration(shownTime)} value={scroll.duration} disabled={busy}
        oninput={(event) => { draggedTime = snapDurationSec(Number(event.currentTarget.value)); }} onchange={(event) => { draggedTime = null; onduration(snapDurationSec(Number(event.currentTarget.value))); }} />
      <button type="button" class="step" aria-label={slowerLabel()} disabled={busy || scroll.duration >= MAX_DURATION_SEC} onclick={() => onduration(scroll.duration + DURATION_STEP_SEC)}>{moreText()}</button>
    </div>
    <p class="caption">{strings.settings_autoscroll_delay}</p>
    <Segmented label={strings.settings_autoscroll_delay} options={DELAY_OPTIONS_SEC} selected={scroll.delay} text={delayLabel} disabled={busy} onselect={ondelay} />
    <button type="button" class="quiet" disabled={busy || scroll.duration === scroll.globalDuration} onclick={() => onduration(null)}><Icon name="restartAlt" />{resetText(scroll.globalDuration)}</button>
  {/if}

  <hr />
  <div class="head"><Icon name="palette" /><h3>{strings.reader_look}</h3></div>
  <LookPicker {layout} {background} disabled={busy} {onlayout} {onbackground}>
    <!-- Android's lyrics header, and on the default layout its verse and chorus, as sketches (W-140). -->
    {#each LYRICS_PICKS as pick (pick.field)}
      {#if pick.kind === 'header' || layout === 'CARDED'}
        <h4>{pick.title}</h4>
        <div class="sketches" role="radiogroup" aria-label={pick.title}>
          {#each variantChoices(pick.field) as value, index (value)}
            <Tile label={pick.names[index]!} sub={pick.subs[index]} selected={lyrics[pick.field] === value} disabled={busy} onclick={() => onlyrics(pick.field, value)}><LyricsSketch kind={pick.kind} {value} /></Tile>
          {/each}
        </div>
      {/if}
    {/each}
    <h4>{strings.settings_theme}</h4>
    <div class="themes" role="group" aria-label={strings.settings_theme}>
      {#each READER_THEMES as item (item.style)}
        <button type="button" aria-pressed={theme === item.style} disabled={busy} onclick={() => ontheme(item.style)}>
          <span class="paper" aria-hidden="true" style:background={item.paper} style:--ink={item.ink}><i></i><i></i><i></i></span>{themeNames[item.style]}
        </button>
      {/each}
    </div>
    {#if themeReset}<div class="reset" role="status"><span>{strings.theme_customizations_reset}</span><button type="button" disabled={busy} onclick={onundotheme}>{strings.undo}</button></div>{/if}
  </LookPicker>
</Sheet>

<style>
  .head { display: flex; align-items: center; gap: 12px; min-height: 36px; color: var(--kl-accent); }
  .head :global(svg) { flex: none; width: 20px; height: 20px; }
  h3 { flex: 1; margin: 0; color: var(--kl-on-surface); font-size: 1rem; font-weight: 600; }
  .value { padding: 4px 10px; border-radius: 999px; background: var(--kl-accent-soft); color: var(--kl-accent); font-size: 0.875rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .sub { margin: -6px 0 6px 32px; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .stepper { display: flex; align-items: center; gap: 10px; margin-top: 6px; }
  .round, .step { display: flex; flex: none; align-items: center; justify-content: center; min-width: 48px; height: 48px; padding: 0; border: 1px solid var(--kl-hairline); border-radius: 999px; background: var(--kl-surface); color: var(--kl-accent); font: inherit; font-size: 0.875rem; font-weight: 600; touch-action: manipulation; }
  .step { padding: 0 12px; }
  .mark { color: var(--kl-accent); font-size: 0.9375rem; font-weight: 600; }
  .mark.big { font-size: 1.625rem; }
  .caption { margin: 14px 2px 8px; color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  hr { margin: 18px 0; border: 0; border-top: 1px solid var(--kl-hairline); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 16px; border: 1px solid var(--kl-pill-inactive-border); border-radius: var(--kl-radius-chip); background: var(--kl-pill-inactive-bg); color: var(--kl-pill-inactive-text); font: inherit; font-size: 0.9375rem; font-weight: 500; touch-action: manipulation; }
  .chip[aria-pressed='true'] { border-color: transparent; background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  .chip :global(svg) { width: 18px; height: 18px; }
  .open { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; margin-top: 6px; padding: 0 2px; border: 0; background: transparent; color: var(--kl-on-surface); font: inherit; text-align: start; touch-action: manipulation; }
  .open :global(svg) { flex: none; width: 20px; height: 20px; color: var(--kl-accent); }
  .open span { flex: 1; }
  .open :global(svg:last-child) { color: var(--kl-on-surface-variant); }
  .quiet { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; margin-top: 6px; padding: 0 4px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  .quiet :global(svg) { width: 20px; height: 20px; }
  button:disabled { opacity: 0.45; }
  h4 { margin: 18px 4px 8px; color: var(--kl-on-surface-variant); font-size: 0.8125rem; font-weight: 600; }
  .sketches { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .themes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .themes button { display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 44px; padding: 6px 4px 8px; border: 1px solid var(--kl-hairline); border-radius: var(--kl-radius-tile); background: var(--kl-surface); color: var(--kl-on-surface); font: inherit; font-size: 0.75rem; touch-action: manipulation; }
  .themes button[aria-pressed='true'] { border-color: var(--kl-accent); box-shadow: 0 0 0 1px var(--kl-accent); color: var(--kl-accent); font-weight: 600; }
  .paper { display: flex; flex-direction: column; gap: 4px; box-sizing: border-box; width: 100%; height: 44px; padding: 8px; border: 1px solid var(--kl-hairline); border-radius: 8px; }
  .paper i { height: 4px; border-radius: 2px; background: var(--ink); }
  .paper i:nth-child(2) { width: 70%; }
  .paper i:nth-child(3) { width: 85%; }
  .reset { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; padding: 2px 4px 2px 14px; border-radius: 999px; background: var(--kl-on-surface); color: var(--kl-surface); font-size: 0.875rem; }
  .reset button { min-width: 44px; min-height: 44px; border: 0; background: transparent; color: inherit; font: inherit; font-weight: 700; }
  .alert { margin: 0 0 10px; color: var(--kl-error); }
</style>
