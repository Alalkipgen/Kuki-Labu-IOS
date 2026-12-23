<script lang="ts">
  // Reader auto-scroll uses Android's saved durations and the shared timing math.
  import { untrack } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { clampDurationSec, DURATION_STEP_SEC, formatDuration, pixelsPerSecond, REDUCED_MOTION_JUMP_LINES, reducedMotionJump, remainingSec, setlistAdvanceHoldSec } from '../../domain/autoScrollMath.ts';
  import type { AutoScrollSettings } from '../../models/autoScroll.ts';
  import { formatString, strings } from '../../strings.gen.ts';

  let { scroll, key, hidden, lineHeight, load, save, previous, next, previousLabel, nextLabel, onprevious, onnext, onenterfocus, favourite, favouriteBusy, favouriteFailed, onfavourite, canUndo, onundo, autoStart, onadvance }: {
    autoStart: boolean; onadvance: (() => void) | null;
    scroll: HTMLElement; key: string; hidden: boolean; lineHeight: number;
    load: (key: string) => Promise<AutoScrollSettings>; save: (key: string, duration: number | null) => Promise<void>;
    previous: number | null; next: number | null; previousLabel: string; nextLabel: string;
    onprevious: () => void; onnext: () => void; onenterfocus: () => void; favourite: boolean; favouriteBusy: boolean; favouriteFailed: boolean; onfavourite: () => void; canUndo: boolean; onundo: () => void;
  } = $props();
  let settings = $state<AutoScrollSettings | null>(null);
  let active = $state(false), running = $state(false), seconds = $state(0), advanceSeconds = $state(0), started = false, progress = $state(0), saving = $state(false), failed = $state(false);
  const left = $derived(remainingSec(settings?.duration ?? 150, progress));
  const statusText = () => advanceSeconds > 0 ? formatString('reader_setlist_next_in', advanceSeconds) : seconds > 0 ? formatString('reader_autoscroll_starting', seconds) : active ? formatString('reader_autoscroll_left', formatDuration(left)) : formatString('reader_autoscroll_total', formatDuration(settings?.duration ?? 150));
  const fasterLabel = () => formatString('reader_autoscroll_faster', DURATION_STEP_SEC);
  const slowerLabel = () => formatString('reader_autoscroll_slower', DURATION_STEP_SEC);
  const resetLabel = () => formatString('reader_autoscroll_reset', formatDuration(settings?.globalDuration ?? 150));

  $effect(() => {
    let live = true;
    void load(key).then((value) => { if (live) settings = value; }).catch(() => { if (live) failed = true; });
    return () => { live = false; };
  });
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
  function stop(): void { pause(); active = false; advanceSeconds = 0; }
  async function adjust(value: number | null): Promise<void> {
    if (!settings || saving) return;
    const updated = value === null ? settings.globalDuration : clampDurationSec(value);
    saving = true;
    try { await save(key, value === null ? null : updated); settings = { ...settings, duration: updated }; failed = false; }
    catch { failed = true; }
    finally { saving = false; }
  }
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

<div class="autoscroll" {hidden}>
  {#if failed}<p role="alert">{strings.web_settings_save_failed}</p>{/if}
  {#if favouriteFailed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  <div class="navigation">
    <button type="button" aria-label={previousLabel} disabled={previous === null} onclick={onprevious}><span aria-hidden="true">‹</span></button>
    <button type="button" aria-label={favourite ? strings.reader_fav_remove : strings.reader_fav_add} aria-pressed={favourite} disabled={favouriteBusy} onclick={onfavourite}><span aria-hidden="true">{favourite ? '♥' : '♡'}</span></button>
    <button type="button" aria-label={strings.reader_focus_enter} onclick={onenterfocus}><span aria-hidden="true">⛶</span></button>
    <button type="button" aria-label={nextLabel} disabled={next === null} onclick={onnext}><span aria-hidden="true">›</span></button>
  </div>
  {#if canUndo}<div class="undo"><span>{strings.favourites_removed}</span><button type="button" onclick={onundo}>{strings.undo}</button></div>{/if}
  {#if settings}
    <div class="status" aria-live="polite">{statusText()}</div>
    <div class="controls">
      <button type="button" aria-label={fasterLabel()} disabled={saving || settings.duration <= 30} onclick={() => adjust(settings!.duration - DURATION_STEP_SEC)}>−</button>
      {#if running}<button type="button" aria-label={strings.reader_autoscroll_pause} onclick={pause}>Ⅱ</button>
      {:else}<button type="button" aria-label={active ? strings.reader_autoscroll_resume_play : strings.reader_autoscroll_play} onclick={play}>▶</button>{/if}
      {#if active}<button type="button" aria-label={strings.reader_autoscroll_stop} onclick={stop}>■</button>{/if}
      <button type="button" aria-label={slowerLabel()} disabled={saving || settings.duration >= 600} onclick={() => adjust(settings!.duration + DURATION_STEP_SEC)}>+</button>
      <button type="button" aria-label={resetLabel()} disabled={saving || settings.duration === settings.globalDuration} onclick={() => adjust(null)}>↺</button>
    </div>
  {/if}
</div>

<style>
  .autoscroll { position: fixed; z-index: 3; bottom: calc(env(safe-area-inset-bottom) + 8px); left: 50%; transform: translateX(-50%); max-width: calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right) - 16px); padding: 4px 8px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--kl-card-bg); color: var(--kl-on-surface); }
  .autoscroll[hidden] { display: none; }
  .undo { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12px; }
  .status { text-align: center; font-size: 12px; }
  .controls, .navigation { display: flex; justify-content: space-between; }
  .navigation button { font-size: 24px; }
  button { min-width: 44px; min-height: 44px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; }
  button:disabled { opacity: .4; }
</style>
