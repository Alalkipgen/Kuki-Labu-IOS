<script lang="ts">
  // Android's StyleCustomizerScreen (W-138): every variant choice in four swipeable tabs, drawn in
  // the draft look so each tile shows what Apply gives. Apply is the only save; Reset clears the
  // draft (with Undo) and leaving with unapplied changes asks first.
  import { tick, type Snippet } from 'svelte';
  import { defaults, hasThemeCustomizations, readerChoicesOnly, serializeOverrides, variantChoices, type UiVariantOverrides } from '../../domain/uiVariants.ts';
  import { styleName } from '../../models/uiStyles.ts';
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { baseSpec, customAttrs, customCss, tileBorder } from '../../theme/customLook.ts';
  import { packIcon, type PackRole } from '../../theme/iconPacks.ts';
  import { cssColor } from '../../theme/tokens.ts';
  import { ACCENTS, BORDERS, CORNERS, presetChoice, resolveSpec } from '../../theme/variants.ts';
  import Icon from '../components/Icon.svelte';
  import LayoutSketch from '../components/LayoutSketch.svelte';
  import LyricsSketch, { LYRICS_PICKS } from '../components/LyricsSketch.svelte';
  import { pager } from '../components/pager.ts';
  import Segmented from '../components/Segmented.svelte';
  import Sheet from '../components/Sheet.svelte';
  import Tile from '../components/Tile.svelte';
  import { layoutLabel, styleLabel } from '../components/styleLabels.ts';
  import { badgeNumber, optionLabel, optionSubtitle, topNumber } from '../components/variantLabels.ts';

  let { save }: { save: (overrides: UiVariantOverrides) => Promise<void> } = $props();
  const same = (a: UiVariantOverrides, b: UiVariantOverrides) => serializeOverrides(a) === serializeOverrides(b);

  // One draft for the visit; a newly saved look (Apply, a restore) replaces it unless it holds picks.
  let draft = $state.raw(look.overrides), from = look.overrides;
  $effect(() => {
    const saved = look.overrides;
    if (saved !== from) { if (same(draft, from)) draft = saved; from = saved; }
  });
  let tab = $state(0), width = $state(0), applying = $state(false), failed = $state(false), asking = $state(false);
  let undo = $state.raw<UiVariantOverrides | null>(null), pages = $state<HTMLElement>();
  const unapplied = $derived(!same(draft, look.overrides));
  const base = $derived(baseSpec(look.style));
  const spec = $derived(resolveSpec(base, draft));
  const attrs = $derived(customAttrs(draft));
  const draftStyle = $derived(`${customCss(look.style, draft, true)};--kl-tile-border:${tileBorder(look.style, draft)}`);
  const sample = (patch: UiVariantOverrides) => customCss(look.style, { ...draft, ...patch }, true);

  function set(key: string, value: string | number | null): void { draft = { ...draft, [key]: value }; undo = null; }
  // Each tab keeps its own place.
  const places = [0, 0, 0, 0];
  async function select(index: number): Promise<void> {
    if (index === tab) return;
    if (pages) places[tab] = pages.scrollTop;
    tab = index;
    await tick();
    if (pages) pages.scrollTop = places[index]!;
  }
  function leave(): void { if (!applying) { if (unapplied) asking = true; else router.back(); } }
  // Browser and Android Back ask too, instead of dropping the draft.
  $effect(() => {
    router.hold(() => { if (!unapplied) return false; asking = true; return true; });
    return () => router.hold(null);
  });
  function discard(): void { asking = false; router.hold(null); router.back(); }
  async function apply(): Promise<void> {
    if (applying || !unapplied) return;
    applying = true;
    try { await save(draft); failed = false; undo = null; } catch { failed = true; } finally { applying = false; }
  }
  function reset(): void {
    const cleared = readerChoicesOnly(draft);
    if (!same(cleared, draft)) { undo = draft; draft = cleared; }
  }

  interface Option { value: string; label: string; sub: string }
  const options = (field: string, group: string, sub: (value: string) => string = (value) => optionSubtitle(group, value)): Option[] =>
    variantChoices(field).map((value) => ({ value, label: optionLabel(group, value), sub: sub(value) }));
  const named = (field: string, names: string[], subs: string[] = []): Option[] => variantChoices(field).map((value, i) => ({ value, label: names[i]!, sub: subs[i] ?? '' }));
  const tabName = (index: number) => [strings.customizer_tab_surface, strings.customizer_tab_sliders, strings.customizer_tab_icons, strings.customizer_tab_lyrics][index]!;
  const CARDS = options('cardStyle', 'card'), ACCENT_OPTIONS = options('accentColor', 'accent');
  const CORNER_OPTIONS = options('cornerRadius', 'corner', (value) => formatString('customizer_corner_value', CORNERS[value]!));
  const WEIGHTS = options('cardBorderWeight', 'border', (value) => formatString('web_border_value', BORDERS[value]!));
  const SLIDERS = options('sliderStyle', 'slider'), DENSITIES = options('listDensity', 'density'), DOCKS = options('dockStyle', 'dock');
  // A pack's tile shows its Library, Search, favourite and Settings icons, as on Android.
  const PACK_ICONS: PackRole[] = ['library', 'search', 'favourite', 'settings'];
  const PACKS = options('iconPack', 'icons'), BADGES = options('badgeStyle', 'badge'), NUMBERS = options('lyricsNumberStyle', 'number');
  const PLAYERS = options('lyricsPlayerDockStyle', 'player'), PLAYS = options('playButtonStyle', 'play'), NAVS = options('navButtonStyle', 'nav');
  const SCROLLS = options('autoScrollButtons', 'scroll');
  const LIST = named('hymnListLayout', [strings.customizer_hymn_list_one_panel, strings.customizer_hymn_list_separate_cards]);
  const BARS = named('bookBarStyle', [strings.customizer_book_bar_bar, strings.customizer_book_bar_pills]);
  const HEIGHTS = named('bookBarHeight', [formatString('customizer_book_bar_height_value', 48), formatString('customizer_book_bar_height_value', 40)]);
  // The lyrics header, verse and chorus, drawn as Android's sketches (W-140).
  const [HEADERS, VERSES, CHORUSES] = LYRICS_PICKS.map((pick) => named(pick.field, [...pick.names], [...pick.subs])) as [Option[], Option[], Option[]];
  const LAYOUTS = variantChoices('readerLayout').map((value) => ({ value, label: layoutLabel(value), sub: optionSubtitle('layout', value) }));
  const baseLabel = () => formatString('customizer_base', styleLabel(styleName(look.style)));
  const blur = $derived(Number(draft.glassBlurDp ?? Math.min(32, Math.max(8, Math.round(base.glassBlurRadius)))));
  const blurValue = () => formatString('customizer_blur_value', blur);
  const shown = (field: string) => (draft[field] as string | null) ?? presetChoice(spec, field);
  const columns = (wide: number) => (width > 0 && width < 320 ? 1 : wide);
  // Android's cards, tab by tab; the glass blur card (no tiles) shows only over glass.
  const preset = defaults();
  interface Card { title: string; field: string; list: Option[]; wide: number; demo?: Snippet<[string]> }
  const c = (title: string, field: string, list: Option[], wide: number, demo?: Snippet<[string]>): Card => ({ title, field, list, wide, demo });
  const cards: Card[][] = $derived([
    [c(strings.customizer_card_architecture, 'cardStyle', CARDS, 2, cardDemo), c(strings.customizer_corner_radius, 'cornerRadius', CORNER_OPTIONS, 3, cornerDemo),
      c(strings.customizer_card_border_weight, 'cardBorderWeight', WEIGHTS, 3, weightDemo),
      ...(spec.surfaceKind === 'GLASS' || draft.dockStyle === 'GLASS_PILL' ? [c(strings.customizer_glass_blur_intensity, 'glassBlurDp', [], 1)] : []),
      c(strings.customizer_accent_color, 'accentColor', ACCENT_OPTIONS, 3, accentDemo)],
    [c(strings.customizer_slider_bar_style, 'sliderStyle', SLIDERS, 1, sliderDemo), c(strings.customizer_list_density, 'listDensity', DENSITIES, 3, densityDemo),
      ...(spec.surfaceKind === 'EDITORIAL_FLAT' ? [] : [c(strings.customizer_hymn_list, 'hymnListLayout', LIST, 2, listDemo)]),
      c(strings.customizer_book_bar_design, 'bookBarStyle', BARS, 2, barDemo), c(strings.customizer_book_bar_height, 'bookBarHeight', HEIGHTS, 2),
      c(strings.customizer_navigation_dock, 'dockStyle', DOCKS, 2, dockDemo)],
    [c(strings.customizer_icon_pack, 'iconPack', PACKS, 2, packDemo), c(strings.customizer_number_badge_style, 'badgeStyle', BADGES, 2, badgeDemo)],
    [c(strings.customizer_lyrics_header, 'lyricsHeaderStyle', HEADERS, 3, headerDemo),
      ...(draft.readerLayout === 'CARDED' ? [c(strings.customizer_lyrics_verse, 'lyricsVerseStyle', VERSES, 3, verseDemo), c(strings.customizer_lyrics_chorus, 'lyricsChorusStyle', CHORUSES, 3, chorusDemo)] : []),
      ...(draft.lyricsHeaderStyle === 'COMFORTABLE' ? [c(strings.customizer_top_bar_number, 'lyricsNumberStyle', NUMBERS, 2, numberDemo)] : []),
      c(strings.customizer_player_dock_style, 'lyricsPlayerDockStyle', PLAYERS, 2, playerDemo), c(strings.customizer_nav_buttons, 'navButtonStyle', NAVS, 2, navDemo),
      c(strings.customizer_auto_scroll_play_button, 'playButtonStyle', PLAYS, 2, playDemo), c(strings.customizer_auto_scroll_buttons, 'autoScrollButtons', SCROLLS, 1, scrollDemo),
      c(strings.customizer_lyrics_page_layout, 'readerLayout', LAYOUTS, 2, layoutDemo)],
  ]);
</script>

{#snippet cardDemo(value: string)}<span class="scene" style={sample({ cardStyle: value })}><i class="mini"></i></span>{/snippet}
{#snippet cornerDemo(value: string)}<span class="scene"><i class="mini" style:border-radius="{CORNERS[value]}px"></i></span>{/snippet}
{#snippet weightDemo(value: string)}<span class="scene" style={sample({ cardBorderWeight: value })}><i class="mini"></i></span>{/snippet}
{#snippet accentDemo(value: string)}<i class="swatch" style:background={cssColor(ACCENTS[value]!)}></i>{/snippet}
{#snippet sliderDemo(value: string)}<span class="ms" data-slider={value}><b></b><i></i></span>{/snippet}
{#snippet densityDemo(value: string)}<span class="lines" data-density={value}><i></i><i></i><i></i></span>{/snippet}
{#snippet listDemo(value: string)}<span class={['stack', { apart: value === 'SEPARATE_CARDS' }]}><i></i><i></i><i></i></span>{/snippet}
{#snippet barDemo(value: string)}<span class={['bar', { apart: value === 'PILLS' }]}><i class="on"></i><i></i><i></i></span>{/snippet}
{#snippet dockDemo(value: string)}<span class="scene" style={sample({ dockStyle: value })}><span class="dock" data-dock={value}><Icon name={packIcon(draft.iconPack, 'library', true)} /><Icon name={packIcon(draft.iconPack, 'search')} /><Icon name={packIcon(draft.iconPack, 'saved')} /></span></span>{/snippet}
{#snippet packDemo(value: string)}<span class="pack">{#each PACK_ICONS as role (role)}<Icon name={packIcon(value, role, role === 'favourite')} />{/each}</span>{/snippet}
{#snippet badgeDemo(value: string)}<span class="scene" style={sample({ badgeStyle: value })}><span class="nb" data-badge={value}>{badgeNumber(value, 7)}</span></span>{/snippet}
{#snippet numberDemo(value: string)}<span class="tbn" data-number={value}>{topNumber(value, 7)}<Icon name="arrowDropDown" /></span>{/snippet}
{#snippet playerDemo(value: string)}<span class="pd" data-dock={value}><i></i><b class="kl-play" data-play={shown('playButtonStyle')}><Icon name="playArrowFilled" /></b><i></i></span>{/snippet}
{#snippet navDemo(value: string)}<span class="pair"><b class="kl-nav" data-nav={value} data-end="start"><Icon name="skipPreviousFilled" /></b><b class="kl-nav" data-nav={value} data-end="end"><Icon name="skipNextFilled" /></b></span>{/snippet}
{#snippet playDemo(value: string)}<b class="kl-play" data-play={value}><Icon name="playArrowFilled" /></b>{/snippet}
{#snippet headerDemo(value: string)}<LyricsSketch kind="header" {value} />{/snippet}
{#snippet verseDemo(value: string)}<LyricsSketch kind="verse" {value} />{/snippet}
{#snippet layoutDemo(value: string)}<LayoutSketch {value} />{/snippet}
{#snippet chorusDemo(value: string)}<LyricsSketch kind="chorus" {value} />{/snippet}
{#snippet scrollDemo(value: string)}<span class="pair"><Icon name={value === 'SKIP' ? 'replay10' : 'remove'} /><Icon name="pauseFilled" /><Icon name={value === 'SKIP' ? 'forward10' : 'add'} /></span>{/snippet}

<div class="customizer" style={draftStyle} data-list={attrs.list} data-slider={attrs.slider} bind:clientWidth={width}>
  <header>
    <button type="button" class="back" aria-label={strings.reader_back} onclick={leave}><Icon name="arrowBack" /></button>
    <div class="titles"><h1>{strings.customizer_title}</h1><p>{baseLabel()}</p></div>
    {#if hasThemeCustomizations(draft)}<span class="pill">{strings.settings_custom_badge}</span>{/if}
  </header>
  <div class="tabs"><Segmented label={strings.customizer_title} options={[0, 1, 2, 3]} selected={tab} text={tabName} onselect={select} /></div>
  <div class="pages" bind:this={pages} {@attach pager(() => ({ index: tab, count: 4, onselect: select }))}>
    {#each cards[tab] as item (item.field)}
      <section class="card">
        <div class="head"><h2>{item.title}</h2>{#if preset[item.field] === null && draft[item.field] !== null}<button type="button" class="preset" onclick={() => set(item.field, null)}>{strings.customizer_use_preset_default}</button>{/if}</div>
        {#if item.list.length}
          <div class="grid" role="radiogroup" aria-label={item.title} style:--cols={columns(item.wide)}>
            {#each item.list as option (option.value)}
              <Tile label={option.label} sub={option.sub} selected={shown(item.field) === option.value} onclick={() => set(item.field, option.value)}>{#if item.demo}{@render item.demo(option.value)}{/if}</Tile>
            {/each}
          </div>
        {:else}
          <div class="value"><span>{strings.customizer_backdrop_blur_radius}</span><span class="pill">{blurValue()}</span></div>
          <input class="slider" type="range" min="8" max="32" step="2" value={blur} style:--f={(blur - 8) / 24} aria-label={strings.customizer_backdrop_blur_radius}
            aria-valuetext={blurValue()} oninput={(event) => set(item.field, Number(event.currentTarget.value))} />
        {/if}
      </section>
    {/each}
  </div>
  <footer>
    {#if undo}<div class="note" role="status"><span>{strings.theme_customizations_reset}</span><button type="button" onclick={() => { draft = undo!; undo = null; }}>{strings.undo}</button></div>{/if}
    {#if failed}<p class="note" role="alert">{strings.web_settings_save_failed}</p>{/if}
    <div class="actions">
      <button type="button" class="quiet" disabled={applying} onclick={reset}>{strings.customizer_reset}</button>
      <button type="button" class="apply" disabled={applying || !unapplied} onclick={apply}>{strings.customizer_apply}</button>
    </div>
  </footer>
</div>
{#if asking}
  <Sheet title={strings.customizer_discard_title} closeLabel={strings.customizer_keep_editing} onclose={() => { asking = false; }}>
    <p class="body">{strings.customizer_discard_body}</p>
    <div class="actions">
      <button type="button" class="quiet" onclick={() => { asking = false; }}>{strings.customizer_keep_editing}</button>
      <button type="button" class="danger" onclick={discard}>{strings.customizer_discard_action}</button>
    </div>
  </Sheet>
{/if}

<style>
  .customizer { display: flex; flex-direction: column; height: 100%; background: var(--kl-backdrop, var(--kl-bg)); color: var(--kl-on-surface); }
  header { display: flex; align-items: center; gap: 8px; padding: env(safe-area-inset-top) calc(env(safe-area-inset-right) + 14px) 0 calc(env(safe-area-inset-left) + 4px); }
  .back { display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 0; background: transparent; color: var(--kl-on-surface); }
  .titles { flex: 1; min-width: 0; }
  h1 { margin: 0; font-size: 1.25rem; line-height: 1.2; }
  .titles p { margin: 0; color: var(--kl-on-surface-variant); font-size: 0.8125rem; }
  .pill { padding: 4px 10px; border-radius: 999px; background: var(--kl-accent-soft); color: var(--kl-accent); font-size: 0.8125rem; font-weight: 600; white-space: nowrap; }
  .tabs { padding: 8px calc(env(safe-area-inset-right) + 14px) 4px calc(env(safe-area-inset-left) + 14px); }
  .pages { flex: 1; overflow-y: auto; padding: 8px calc(env(safe-area-inset-right) + 14px) 16px calc(env(safe-area-inset-left) + 14px); }
  .card { margin-bottom: 14px; padding: 14px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--kl-glass); box-shadow: var(--kl-shadow); }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 32px; margin-bottom: 10px; }
  h2 { margin: 0; color: var(--kl-accent); font-size: 0.75rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
  .preset { min-height: 44px; margin: -6px -8px; padding: 0 8px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-size: 0.8125rem; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 8px; }
  .value { display: flex; align-items: center; justify-content: space-between; font-size: 0.875rem; }
  footer { padding: 8px calc(env(safe-area-inset-right) + 14px) calc(env(safe-area-inset-bottom) + 10px) calc(env(safe-area-inset-left) + 14px); border-top: 1px solid var(--kl-hairline); background: var(--kl-nav-bg); }
  .note { display: flex; align-items: center; justify-content: space-between; margin: 0 0 8px; font-size: 0.875rem; }
  .note button { min-height: 44px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-weight: 600; }
  .actions { display: flex; gap: 10px; }
  .actions button { flex: 1; min-height: 48px; border: 0; border-radius: 999px; font: inherit; font-weight: 600; touch-action: manipulation; }
  .quiet { background: var(--kl-hairline); color: var(--kl-on-surface); }
  .apply { background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  .apply:disabled { opacity: .45; }
  .danger { background: var(--kl-error); color: var(--kl-surface); }
  .body { margin: 0 4px 16px; }
  /* Tile samples, drawn in each choice's own look. */
  .scene { display: flex; justify-content: center; width: 100%; padding: 6px; box-sizing: border-box; border-radius: 8px; background: var(--kl-bg); }
  .mini { width: 70%; height: 24px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: min(var(--kl-radius-card), 12px); background: var(--kl-glass); box-shadow: var(--kl-shadow); }
  .swatch { width: 28px; height: 28px; border-radius: 50%; }
  .ms { position: relative; display: flex; align-items: center; width: 100%; height: 24px; background: var(--sl-ticks); }
  .ms b { flex: 1; height: var(--sl-h); border: var(--sl-frame); border-radius: var(--sl-r); background: var(--sl-paint) 0 0 / 60% 100% no-repeat, var(--sl-track); box-shadow: var(--sl-glow); }
  .ms i { position: absolute; top: 50%; left: 60%; box-sizing: border-box; width: var(--sl-tw); height: var(--sl-th); margin: calc(var(--sl-th) / -2) 0 0 calc(var(--sl-tw) / -2); border: var(--sl-tb); border-radius: var(--sl-tr); background: var(--sl-thumb); box-shadow: var(--sl-ts); }
  .lines, .stack, .bar, .pair, .dock, .pd { display: flex; align-items: center; justify-content: center; gap: 4px; width: 100%; }
  .lines, .stack { flex-direction: column; align-items: stretch; }
  .lines i { height: 4px; border-radius: 2px; background: var(--kl-hairline); }
  .lines[data-density='COMPACT'] { gap: 2px; }
  .lines[data-density='COZY'] { gap: 7px; }
  .stack { gap: 0; overflow: hidden; border: 1px solid var(--kl-tile-border); border-radius: 6px; }
  .stack i, .bar i { height: 8px; margin: 3px 5px; border-radius: 3px; background: var(--kl-hairline); }
  .stack.apart { gap: 3px; border: 0; }
  .stack.apart i { margin: 0; height: 10px; border: 1px solid var(--kl-tile-border); background: var(--kl-card-bg); }
  .bar { gap: 0; padding: 2px; border-radius: 999px; background: var(--kl-hairline); }
  .bar i { flex: 1; height: 12px; margin: 0 2px; border-radius: 999px; background: transparent; }
  .bar .on { background: var(--kl-pill-active-bg); }
  .bar.apart { gap: 4px; padding: 0; background: none; }
  .bar.apart i { margin: 0; border: 1px solid var(--kl-tile-border); }
  .bar.apart .on { border-color: transparent; }
  .dock { gap: 8px; padding: 6px 10px; border: 1px solid var(--kl-nav-border); border-radius: var(--kl-radius-dock); background: var(--kl-nav-bg); color: var(--kl-nav-inactive-tint); -webkit-backdrop-filter: var(--kl-dock-blur, var(--kl-blur)); backdrop-filter: var(--kl-dock-blur, var(--kl-blur)); }
  .dock :global(svg) { width: 16px; height: 16px; }
  .dock :global(svg:first-child) { color: var(--kl-nav-active-tint); }
  .pd { gap: 6px; height: 34px; border: 1px solid var(--kl-nav-border); border-radius: 17px; background: var(--kl-nav-bg); }
  .pd i { width: 16px; height: 16px; border-radius: 50%; background: var(--kl-hairline); }
  .pd[data-dock='SPLIT_THREE_POD'] { border: 0; background: none; }
  .pd[data-dock='SPLIT_THREE_POD'] i { width: 26px; height: 26px; background: var(--kl-nav-bg); border: 1px solid var(--kl-nav-border); }
  .pd[data-dock='NEO_BRUTAL'] { border: 2px solid var(--kl-dock-ink); border-radius: 6px; box-shadow: 3px 3px 0 var(--kl-dock-ink); background: var(--kl-card-bg); }
  .pd[data-dock='FRAMELESS_MINIMAL'] { border-width: 2px 0 0; border-radius: 0; background: none; }
  .pd .kl-play { --kl-play: 28px; }
  .pair .kl-nav { --kl-nav-size: 30px; }
  .pair :global(svg) { width: 18px; height: 18px; }
  .scene .nb { min-height: 26px; }
  .pack { display: flex; justify-content: space-between; width: 100%; padding: 8px; box-sizing: border-box; border-radius: 10px; background: var(--kl-bg); }
  .pack :global(svg) { width: 21px; height: 21px; }
</style>
