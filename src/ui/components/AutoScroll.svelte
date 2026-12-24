<script lang="ts">
  // Android's ReaderDock: one floating pill. Idle: ♥ · ⏮ · ▶ · ⏭ · focus; running: − · ⏮ · ❚❚ · ⏭ · +;
  // paused: ♥ · ⏮ · ▶ · ⏭ · ■. The countdown shows in a chip above it. The reader owns the saved
  // times (its Aa sheet sets them too); the dock scrolls with the shared timing math.
  import { untrack } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { DURATION_STEP_SEC, formatDuration, MAX_DURATION_SEC, MIN_DURATION_SEC, pixelsPerSecond, REDUCED_MOTION_JUMP_LINES, reducedMotionJump, remainingSec, setlistAdvanceHoldSec } from '../../domain/autoScrollMath.ts';
  import type { AutoScrollSettings } from '../../models/autoScroll.ts';
  import { formatString, strings } from '../../strings.gen.ts';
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
  {#if failed}<p class="note" role="alert">{strings.web_settings_save_failed}</p>{/if}
  {#if favouriteFailed}<p class="note" role="alert">{strings.web_saved_failed}</p>{/if}
  {#if notice}<p class="note" role={notice.alert ? 'alert' : 'status'}>{notice.text}</p>{/if}
  {#if canUndo}<div class="note undo"><span>{strings.favourites_removed}</span><button type="button" onclick={onundo}>{strings.undo}</button></div>{/if}
  <!-- Always read out; seen only while counting down. -->
  <div class={['status', seconds > 0 || advanceSeconds > 0 ? 'note' : 'unseen']} aria-live="polite">{statusText()}</div>
  <div class="dock">
    {#if active}<span class="progress" aria-hidden="true" style:width={`${progress * 100}%`}></span>{/if}
    {#if running && settings}
      <button type="button" class="side" aria-label={fasterLabel()} disabled={saving || settings.duration <= MIN_DURATION_SEC} onclick={() => onduration(settings.duration - DURATION_STEP_SEC)}><Icon name="remove" /></button>
    {:else}
      <button type="button" class={['side', { loved: favourite }]} aria-label={favourite ? strings.reader_fav_remove : strings.reader_fav_add} aria-pressed={favourite} disabled={favouriteBusy} onclick={onfavourite}><Icon name={favourite ? 'favoriteFilled' : 'favorite'} /></button>
    {/if}
    <button type="button" class="side ring" aria-label={previousLabel} disabled={previous === null} onclick={onprevious}><Icon name="skipPreviousFilled" /></button>
    {#if running}<button type="button" class="play" aria-label={strings.reader_autoscroll_pause} onclick={pause}><Icon name="pauseFilled" /></button>
    {:else}<button type="button" class="play" aria-label={active ? strings.reader_autoscroll_resume_play : strings.reader_autoscroll_play} disabled={!settings} onclick={play}><Icon name="playArrowFilled" /></button>{/if}
    <button type="button" class="side ring" aria-label={nextLabel} disabled={next === null} onclick={onnext}><Icon name="skipNextFilled" /></button>
    {#if running && settings}
      <button type="button" class="side" aria-label={slowerLabel()} disabled={saving || settings.duration >= MAX_DURATION_SEC} onclick={() => onduration(settings.duration + DURATION_STEP_SEC)}><Icon name="add" /></button>
    {:else if active}
      <button type="button" class="side" aria-label={strings.reader_autoscroll_stop} onclick={stop}><Icon name="stopFilled" /></button>
    {:else}
      <button type="button" class="side" aria-label={strings.reader_focus_enter} onclick={onenterfocus}><Icon name="fullscreen" /></button>
    {/if}
  </div>
</div>

<style>
  /* Only the pill and its notes take taps; the strip around them leaves the page reachable. */
  .autoscroll { position: fixed; z-index: 3; right: 0; bottom: calc(env(safe-area-inset-bottom) + 12px); left: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0 calc(env(safe-area-inset-right) + 8px) 0 calc(env(safe-area-inset-left) + 8px); pointer-events: none; }
  .autoscroll[hidden] { display: none; }
  .autoscroll > * { pointer-events: auto; }
  .dock, .note { position: relative; box-sizing: border-box; max-width: 100%; border: 1px solid var(--kl-nav-border); background: var(--reader-dock, var(--kl-nav-bg)); box-shadow: var(--kl-shadow); color: var(--kl-on-surface); -webkit-backdrop-filter: var(--kl-blur); backdrop-filter: var(--kl-blur); }
  .dock { display: flex; align-items: center; gap: 6px; padding: 8px; border-radius: var(--kl-radius-dock); overflow: hidden; }
  .note { margin: 0; padding: 6px 14px; border-radius: 999px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .undo { display: flex; align-items: center; gap: 6px; padding: 0 4px 0 14px; }
  .undo button { min-width: 44px; min-height: 44px; padding: 0 10px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; }
  .progress { position: absolute; top: 0; left: 0; height: 3px; background: var(--kl-accent); }
  button { display: flex; flex: none; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 50%; background: transparent; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .side { width: 48px; height: 48px; color: var(--kl-on-surface); }
  .side :global(svg) { width: 24px; height: 24px; }
  .ring { border: 1.5px solid var(--kl-hairline); }
  .loved { color: var(--kl-heart); }
  .play { width: 60px; height: 60px; background: var(--kl-accent); color: var(--reader-dock, var(--kl-on-accent)); box-shadow: var(--kl-shadow); }
  .play :global(svg) { width: 32px; height: 32px; }
  button:disabled { opacity: .4; }
</style>
