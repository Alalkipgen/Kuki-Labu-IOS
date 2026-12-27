<script lang="ts">
  import UpdatePrompt from './UpdatePrompt.svelte';
  import { app } from '../../state/app.svelte.ts';
  // Android's ReaderDock: one floating pill. Idle: ♥ · ⏮ · ▶ · ⏭ · focus; running: − · ⏮ · ❚❚ · ⏭ · +;
  // paused: ♥ · ⏮ · ▶ · ⏭ · ■. The countdown shows in a chip above it. The reader owns the saved
  // times (its Aa sheet sets them too); the dock scrolls with the shared timing math.
  import { untrack } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { DURATION_STEP_SEC, formatDuration, MAX_DURATION_SEC, MIN_DURATION_SEC, pixelsPerSecond, REDUCED_MOTION_JUMP_LINES, reducedMotionJump, remainingSec, setlistAdvanceHoldSec } from '../../domain/autoScrollMath.ts';
  import type { AutoScrollSettings } from '../../models/autoScroll.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { look } from '../../state/look.svelte.ts';
  import { packIcon } from '../../theme/iconPacks.ts';
  import Icon from './Icon.svelte';

  let { scroll, settings, saving, failed, onduration, hidden, lineHeight, previous, next, previousLabel, nextLabel, onprevious, onnext, onenterfocus, favourite, favouriteBusy, favouriteFailed, onfavourite, canUndo, onundo, autoStart, onadvance, notice = null }: {
    autoStart: boolean; onadvance: (() => void) | null; notice?: { text: string; alert?: boolean } | null;
    scroll: HTMLElement; settings: AutoScrollSettings | null; saving: boolean; failed: boolean; onduration: (value: number) => void; hidden: boolean; lineHeight: number;
    previous: number | null; next: number | null; previousLabel: string; nextLabel: string;
    onprevious: () => void; onnext: () => void; onenterfocus: () => void; favourite: boolean; favouriteBusy: boolean; favouriteFailed: boolean; onfavourite: () => void; canUndo: boolean; onundo: () => void;
  } = $props();
  let active = $state(false), running = $state(false), seconds = $state(0), advanceSeconds = $state(0), started = false, progress = $state(0);
  const left = $derived(remainingSec(settings?.duration ?? 150, progress));
  const statusText = () => advanceSeconds > 0 ? formatString('reader_setlist_next_in', advanceSeconds) : seconds > 0 ? formatString('reader_autoscroll_starting', seconds) : active ? formatString('reader_autoscroll_left', formatDuration(left)) : formatString('reader_autoscroll_total', formatDuration(settings?.duration ?? 150));
  const fasterLabel = () => formatString('reader_autoscroll_faster', DURATION_STEP_SEC);
  const slowerLabel = () => formatString('reader_autoscroll_slower', DURATION_STEP_SEC);
  // The Customizer's dock, play and neighbour looks (W-138); skip icons put ⏮ and ⏭ at the ends.
  const o = $derived(look.overrides);
  const skip = $derived(running && o.autoScrollButtons === 'SKIP');
  const START = 'start', END = 'end';

  $effect(() => { if (autoStart && settings && !started) { started = true; play(); } });
  function play(): void {
    if (!settings) return;
    if (!active) {
      if (scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 1) scroll.scrollTop = 0;
      seconds = settings.delay;
    }
    active = true; running = true;
  }
  function pause(): void { running = false; seconds = 0; }
  function stop(): void { pause(); active = false; advanceSeconds = 0; progress = 0; }
  $effect(() => {
    const touch = (event: PointerEvent) => {
      if (running && event.target instanceof Element && !event.target.closest('.autoscroll')) pause();
    };
    scroll.addEventListener('pointerdown', touch);
    return () => scroll.removeEventListener('pointerdown', touch);
  });
  $effect(() => {
    if (!running || !settings) return;
    let frame = 0, last = 0, owed = 0, wait = untrack(() => seconds) * 1000, advanceWait = untrack(() => advanceSeconds) * 1000, duration = settings.duration;
    const tick = (now: number) => {
      if (last) {
        const elapsed = Math.min(100, Math.max(0, now - last));
        if (advanceWait > 0) {
          advanceWait = Math.max(0, advanceWait - elapsed); advanceSeconds = Math.ceil(advanceWait / 1000);
          if (!advanceWait) { onadvance?.(); return; }
        } else if (wait > 0) { wait = Math.max(0, wait - elapsed); seconds = Math.ceil(wait / 1000); }
        else {
          const total = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
          if (scroll.scrollTop >= total - 1) {
            progress = 1;
            if (settings!.autoAdvance && onadvance) { advanceSeconds = setlistAdvanceHoldSec(scroll.clientHeight, pixelsPerSecond(Math.max(total, 1200), duration)); advanceWait = advanceSeconds * 1000; }
            else { stop(); return; }
          } else {
          owed += pixelsPerSecond(Math.max(total, 1200), duration) * elapsed / 1000;
          const amount = prefersReducedMotion.current ? reducedMotionJump(owed, lineHeight * REDUCED_MOTION_JUMP_LINES) : Math.floor(owed);
          if (amount > 0) { scroll.scrollTop += amount; owed -= amount; }
          progress = total ? Math.min(1, scroll.scrollTop / total) : 1;
          }
        }
      }
      last = now; frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="autoscroll paged" {hidden}>
  {#if app.updateReady}<UpdatePrompt docked onreload={() => app.applyUpdate()} />{/if}
  {#if failed}<p class="note" role="alert">{strings.web_settings_save_failed}</p>{/if}
  {#if favouriteFailed}<p class="note" role="alert">{strings.web_saved_failed}</p>{/if}
  {#if notice}<p class="note" role={notice.alert ? 'alert' : 'status'}>{notice.text}</p>{/if}
  {#if canUndo}<div class="note undo"><span>{strings.favourites_removed}</span><button type="button" onclick={onundo}>{strings.undo}</button></div>{/if}
  <!-- Always read out; seen only while counting down. -->
  <div class={['status', seconds > 0 || advanceSeconds > 0 ? 'note' : 'unseen']} aria-live="polite">{statusText()}</div>
  {#snippet prev(end?: string)}<button type="button" class="kl-nav" data-nav={o.navButtonStyle} data-end={end} aria-label={previousLabel} disabled={previous === null} onclick={onprevious}><Icon name="skipPreviousFilled" /></button>{/snippet}
  {#snippet nextB(end?: string)}<button type="button" class="kl-nav" data-nav={o.navButtonStyle} data-end={end} aria-label={nextLabel} disabled={next === null} onclick={onnext}><Icon name="skipNextFilled" /></button>{/snippet}
  {#snippet faster(end?: string)}<button type="button" class="kl-nav" data-nav={o.navButtonStyle} data-end={end} aria-label={fasterLabel()} disabled={saving || !settings || settings.duration <= MIN_DURATION_SEC} onclick={() => settings && onduration(settings.duration - DURATION_STEP_SEC)}><Icon name={skip ? 'replay10' : 'remove'} /></button>{/snippet}
  {#snippet slower(end?: string)}<button type="button" class="kl-nav" data-nav={o.navButtonStyle} data-end={end} aria-label={slowerLabel()} disabled={saving || !settings || settings.duration >= MAX_DURATION_SEC} onclick={() => settings && onduration(settings.duration + DURATION_STEP_SEC)}><Icon name={skip ? 'forward10' : 'add'} /></button>{/snippet}
  <div class="dock" data-dock={o.lyricsPlayerDockStyle} style:--p={progress}>
    {#if active}<span class="progress" aria-hidden="true"></span>{/if}
    {#if skip}{@render prev()}
    {:else if running}{@render faster()}
    {:else}
      <button type="button" class={['side', { loved: favourite }]} aria-label={favourite ? strings.reader_fav_remove : strings.reader_fav_add} aria-pressed={favourite} disabled={favouriteBusy} onclick={onfavourite}><Icon name={packIcon(o.iconPack, 'favourite', favourite)} /></button>
    {/if}
    <div class={['center', { grouped: o.navButtonStyle === 'ACCENT_RING' }]}>
      {#if skip}{@render faster(START)}{:else}{@render prev(START)}{/if}
      {#if running}<button type="button" class="kl-play" data-play={o.playButtonStyle} aria-label={strings.reader_autoscroll_pause} onclick={pause}><Icon name="pauseFilled" /></button>
      {:else}<button type="button" class="kl-play" data-play={o.playButtonStyle} aria-label={active ? strings.reader_autoscroll_resume_play : strings.reader_autoscroll_play} disabled={!settings} onclick={play}><Icon name="playArrowFilled" /></button>{/if}
      {#if skip}{@render slower(END)}{:else}{@render nextB(END)}{/if}
    </div>
    {#if skip}{@render nextB()}
    {:else if running}{@render slower()}
    {:else if active}
      <button type="button" class="kl-play" data-play={o.playButtonStyle} style:--kl-play="48px" aria-label={strings.reader_autoscroll_stop} onclick={stop}><Icon name="stopFilled" /></button>
    {:else}
      <button type="button" class="side" aria-label={strings.reader_focus_enter} onclick={onenterfocus}><Icon name="fullscreen" /></button>
    {/if}
  </div>
</div>

<style>
  /* Only the pill and its notes take taps; the strip around them leaves the page reachable. */
  .autoscroll { position: fixed; z-index: 3; right: 0; bottom: calc(env(safe-area-inset-bottom) + 12px); left: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0 calc(env(safe-area-inset-right) + 14px) 0 calc(env(safe-area-inset-left) + 14px); pointer-events: none; }
  .autoscroll[hidden] { display: none; }
  .autoscroll > * { pointer-events: auto; }
  .dock, .note { position: relative; box-sizing: border-box; max-width: 100%; border: 1px solid var(--kl-nav-border); background: var(--reader-dock, var(--kl-nav-bg)); box-shadow: var(--kl-shadow); color: var(--kl-on-surface); -webkit-backdrop-filter: var(--kl-blur); backdrop-filter: var(--kl-blur); }
  .dock { display: flex; align-items: center; gap: 6px; width: 100%; height: 72px; padding: 6px 9px 0; border-radius: 36px; overflow: hidden; --inset: 30px; }
  .note { margin: 0; padding: 6px 14px; border-radius: 999px; font-size: 0.875rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .undo { display: flex; align-items: center; gap: 6px; padding: 0 4px 0 14px; }
  .undo button { min-width: 44px; min-height: 44px; padding: 0 10px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; }
  .progress { position: absolute; top: 7px; left: var(--inset); width: calc((100% - 2 * var(--inset)) * var(--p)); height: 3px; border-radius: 2px; background: var(--kl-accent); }
  .center { display: flex; flex: 1; align-items: center; justify-content: space-evenly; min-width: 0; }
  .grouped { justify-content: center; gap: 4px; }
  button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .side { display: flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--kl-on-surface); }
  .side :global(svg), .kl-nav :global(svg) { width: 24px; height: 24px; }
  .loved { color: var(--kl-heart); }
  button:disabled { opacity: .4; }
  /* The Customizer's other docks: a hard-shadowed box, three pods, or no box at all. */
  .dock[data-dock='NEO_BRUTAL'] { border: 2px solid var(--kl-dock-ink); border-radius: 10px; background: var(--kl-card-bg); box-shadow: 4px 4px 0 var(--kl-dock-ink); -webkit-backdrop-filter: none; backdrop-filter: none; --inset: 0px; }
  .dock[data-dock='NEO_BRUTAL'] .progress { top: 0; height: 5px; border-radius: 0; }
  .dock[data-dock='SPLIT_THREE_POD'], .dock[data-dock='FRAMELESS_MINIMAL'] { overflow: visible; padding: 0; border: 0; background: none; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .dock[data-dock='SPLIT_THREE_POD'] { gap: 8px; height: 64px; --inset: 98px; }
  .dock[data-dock='SPLIT_THREE_POD'] > button, .dock[data-dock='SPLIT_THREE_POD'] > .center { height: 64px; border: 1px solid var(--kl-nav-border); background: var(--reader-dock, var(--kl-nav-bg)); box-shadow: var(--kl-shadow); -webkit-backdrop-filter: var(--kl-blur); backdrop-filter: var(--kl-blur); }
  .dock[data-dock='SPLIT_THREE_POD'] > button { width: 64px; border-radius: 50%; }
  .dock[data-dock='SPLIT_THREE_POD'] > .center { border-radius: 32px; }
  .dock[data-dock='FRAMELESS_MINIMAL'] { --inset: 14px; }
  .dock[data-dock='FRAMELESS_MINIMAL'] .progress { top: 0; }
</style>
