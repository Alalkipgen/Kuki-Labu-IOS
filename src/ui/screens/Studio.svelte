<script lang="ts">
  // Theme (Android's UiStyleStudioScreen): every style as a small preview card, drawn with that
  // style's own CSS. A pick that resets customizations offers Undo.
  import { BARE_BADGE, PREVIEW_SHAPE, STYLE_NAMES, styleName, type PickUndo, type StyleName } from '../../models/uiStyles.ts';
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { CUSTOMIZER_PATH } from '../../state/routes.ts';
  import { strings } from '../../strings.gen.ts';
  import Icon from '../components/Icon.svelte';
  import { styleLabel, styleSubtitle } from '../components/styleLabels.ts';

  let { pick, undo }: { pick: (style: StyleName) => Promise<PickUndo | null>; undo: (value: PickUndo) => Promise<void> } = $props();
  let reset = $state.raw<PickUndo | null>(null), busy = $state(false), failed = $state(false);
  const selected = $derived(look.theme === 'DYNAMIC' ? null : styleName(look.style));

  async function choose(style: StyleName): Promise<void> {
    if (busy) return; busy = true;
    try { const value = await pick(style); if (value) reset = value; failed = false; } catch { failed = true; }
    finally { busy = false; }
  }
  async function restore(): Promise<void> {
    if (busy || !reset) return; busy = true;
    try { await undo(reset); reset = null; failed = false; } catch { failed = true; } finally { busy = false; }
  }
</script>

<div class="studio">
  <h1>{strings.settings_theme}</h1>
  <button type="button" class="customize" onclick={() => router.open(CUSTOMIZER_PATH)}><Icon name="tune" />{strings.settings_customize_theme}</button>
  {#if failed}<p role="alert">{strings.web_settings_save_failed}</p>{/if}
  <ul>
    {#each STYLE_NAMES as style (style)}
      <li>
        <button type="button" class="card" data-preview={style} data-shape={PREVIEW_SHAPE[style]} aria-pressed={selected === style} onclick={() => choose(style)}>
          <span class="hero" aria-hidden="true"><span class="bar"></span><span class="dot"></span></span>
          <span class="rows" aria-hidden="true">
            <span class="row"><span class={['badge', { bare: BARE_BADGE.includes(style) }]}></span><span class="line"></span></span>
            <span class="row"><span class={['badge', { bare: BARE_BADGE.includes(style) }]}></span><span class="line"></span></span>
          </span>
          <span class="foot">
            <span class="names"><span class="name">{styleLabel(style)}</span><span class="sub">{styleSubtitle(style)}</span></span>
            {#if selected === style}<span class="check"><Icon name="check" /></span>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>
  {#if reset}
    <div class="undo" role="status"><span>{strings.theme_customizations_reset}</span><button type="button" disabled={busy} onclick={restore}>{strings.undo}</button></div>
  {/if}
</div>

<style>
  .studio { --app-accent: var(--kl-accent); padding: 0 calc(env(safe-area-inset-right) + 14px) calc(env(safe-area-inset-bottom) + 24px) calc(env(safe-area-inset-left) + 14px); }
  h1 { margin: 0 0 12px; font-size: 1.5rem; }
  .customize { display: flex; align-items: center; gap: 8px; min-height: 44px; margin: -4px 0 12px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--kl-accent-soft); color: var(--kl-accent); font: inherit; font-weight: 600; touch-action: manipulation; }
  p { color: var(--kl-on-surface); }
  ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
  li { display: flex; }
  .card { display: flex; flex: 1; flex-direction: column; min-width: 0; padding: 10px; border: 1px solid var(--kl-card-border); border-radius: 16px; background: var(--kl-bg); color: var(--kl-on-surface); font: inherit; text-align: start; touch-action: manipulation; }
  .card[aria-pressed='true'] { border: 2.25px solid var(--app-accent); }
  .hero { display: flex; align-items: center; justify-content: space-between; height: 20px; padding: 0 6px; border-radius: calc(var(--kl-radius-hero) * .25); background: linear-gradient(90deg, var(--kl-hero-start), var(--kl-hero-end)); }
  .bar { width: 36px; height: 4px; border-radius: 99px; background: var(--kl-hero-title); opacity: .85; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--kl-hero-arrow-bg); }
  .rows { display: flex; flex-direction: column; gap: 3px; margin: 6px 0 8px; }
  .row { display: flex; box-sizing: border-box; align-items: center; gap: 4px; height: 13px; padding: 0 4px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: calc(var(--kl-radius-card) * .232); background: var(--kl-card-bg); }
  .card[data-shape='flat'] .row { border: 0; border-radius: 0; background: none; }
  .card[data-shape='flat'] .row + .row { border-top: var(--kl-card-border-width) solid var(--kl-card-border); }
  .card[data-shape='brutal'] .row { box-shadow: 2px 2px 0 #111; }
  .card[data-shape='cut'] :is(.hero, .row) { border-radius: 0; clip-path: polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px), 0 3px); }
  .badge { width: 6px; height: 6px; border-radius: calc(var(--kl-radius-badge) * .232); background: var(--kl-badge-bg); }
  .badge.bare { background: var(--kl-badge-text); }
  .line { width: 46px; height: 3px; border-radius: 99px; background: var(--kl-on-surface); opacity: .45; }
  .foot { display: flex; justify-content: space-between; gap: 4px; margin-top: auto; }
  .names { flex: 1; min-width: 0; }
  .name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font-size: 0.8125rem; font-weight: 600; }
  .sub { display: block; overflow: hidden; margin-top: 2px; color: var(--kl-on-surface-variant); font-size: 0.6875rem; text-overflow: ellipsis; white-space: nowrap; }
  .check { display: flex; flex: none; align-items: center; justify-content: center; width: 19px; height: 19px; border-radius: 50%; background: var(--kl-pill-active-bg); color: var(--kl-pill-active-text); }
  .check :global(svg) { width: 12px; height: 12px; }
  .undo { position: sticky; bottom: calc(env(safe-area-inset-bottom) + 8px); display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; padding: 4px 12px; border-radius: var(--kl-radius-card); background: var(--kl-on-surface); color: var(--kl-bg); }
  .undo button { min-width: 44px; min-height: 44px; border: 0; background: transparent; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; touch-action: manipulation; }
</style>
