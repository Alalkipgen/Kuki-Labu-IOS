// Android's CategoryPager on the web (W-137): a book, search filter or Saved tab page follows a
// mostly-sideways drag and settles on its neighbour with the reader's PageSwipe rules, while the
// book bar or tabs above it stay the way to get there by tap. Vertical scrolling stays native
// (`touch-action: pan-y`); drags from controls, fields and the left edge (iOS back) are left alone.
import { endSwipe, moveSwipe, startSwipe, type ReaderSwipe } from '../../state/readerSwipe.ts';

export interface PagerOptions { index: number; count: number; onselect: (index: number) => void }

// iOS Safari's back swipe starts at the screen edge.
export const EDGE_PX = 28;
// Hymn rows and Customizer tiles are the page itself, so a drag over one still turns it (it never
// opens the row or picks the tile).
const CONTROLS = 'input, textarea, select, button:not([data-page]), label, summary, dialog, [contenteditable], [role="slider"], a:not([data-row])';
const SETTLE_MS = 220;

const reduced = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function startsPager(target: EventTarget | null, x: number): boolean {
  return x >= EDGE_PX && target instanceof Element && !target.closest(CONTROLS);
}

// An attachment: `{@attach pager(() => ({ index, count, onselect }))}`. Options are read only during
// a drag, so a new page never re-attaches the listeners.
export const pager = (read: () => PagerOptions) => (node: HTMLElement): (() => void) => {
  let options: PagerOptions = { index: 0, count: 0, onselect: () => {} };
  let gesture: ReaderSwipe | null = null;
  let pointer = -1;
  node.style.touchAction = 'pan-y';

  const canPrev = () => options.index > 0;
  const canNext = () => options.index < options.count - 1;
  const place = (offset: number) => { node.style.transform = offset ? `translateX(${offset}px)` : ''; };
  // A drag that turned the page must not also open the row it started on.
  const swallowClick = () => {
    const stop = (event: Event) => { event.preventDefault(); event.stopPropagation(); };
    node.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => node.removeEventListener('click', stop, { capture: true }), 0);
  };
  const glide = (from: number, opacity: number) => {
    if (reduced() || typeof node.animate !== 'function') return;
    node.animate([{ transform: `translateX(${from}px)`, opacity }, { transform: 'translateX(0)', opacity: 1 }], { duration: SETTLE_MS, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  };

  const up = (event: PointerEvent) => end(event, false);
  const cancel = (event: PointerEvent) => end(event, true);
  // A press can end outside the page (on the tab bar, past the window edge) where the page never
  // hears it, so the release is watched on the window for as long as a drag is live.
  const watch = (on: boolean) => {
    for (const [type, listener] of [['pointerup', up], ['pointercancel', cancel]] as const) {
      if (on) window.addEventListener(type, listener, true);
      else window.removeEventListener(type, listener, true);
    }
  };
  function stop(): void {
    if (gesture) watch(false);
    gesture = null; pointer = -1;
  }

  function down(event: PointerEvent): void {
    options = read();
    if (!event.isPrimary) return;
    // A new primary press means the last one was released somewhere unheard: drop that drag.
    if (gesture) { stop(); place(0); }
    if (options.count < 2 || event.button !== 0 || !startsPager(event.target, event.clientX)) return;
    pointer = event.pointerId;
    gesture = startSwipe(event.clientX, event.clientY, event.timeStamp);
    watch(true);
  }
  function move(event: PointerEvent): void {
    if (!gesture || event.pointerId !== pointer) return;
    const pending = gesture.axis === 'pending';
    gesture = moveSwipe(gesture, event.clientX, event.clientY, event.timeStamp, node.clientWidth, canPrev(), canNext());
    if (gesture.axis === 'vertical') { stop(); return; }
    if (gesture.axis !== 'horizontal') return;
    if (pending) { try { node.setPointerCapture(event.pointerId); } catch { /* The pointer may be gone. */ } }
    if (event.cancelable) event.preventDefault();
    place(gesture.offset);
  }
  function end(event: PointerEvent, cancelled: boolean): void {
    if (!gesture || event.pointerId !== pointer) return;
    const width = node.clientWidth, offset = gesture.offset, turned = gesture.axis === 'horizontal';
    const result = cancelled ? 0 : endSwipe(gesture, event.timeStamp, width, canPrev(), canNext());
    stop();
    place(0);
    if (turned) swallowClick();
    if (result) {
      options.onselect(options.index + result);
      glide(result * Math.min(width * 0.35, 120), 0.4);
    } else if (offset) glide(offset, 1);
  }
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('lostpointercapture', cancel);
  return () => {
    stop();
    node.removeEventListener('pointerdown', down);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('lostpointercapture', cancel);
  };
};
