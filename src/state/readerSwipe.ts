// Pointer intent and release use the same follow/settle rules as Android PageSwipe.
import { follow, settle } from '../domain/pageSwipe.ts';

const INTENT_PX = 8;
const FLING_PX_PER_SEC = 800;
const FLING_MAX_AGE_MS = 120;
export interface ReaderSwipe {
  startX: number; startY: number; lastX: number; lastTime: number;
  axis: 'pending' | 'horizontal' | 'vertical'; offset: number; velocity: number;
}
export function startSwipe(x: number, y: number, time: number): ReaderSwipe {
  return { startX: x, startY: y, lastX: x, lastTime: time, axis: 'pending', offset: 0, velocity: 0 };
}
export function moveSwipe(s: ReaderSwipe, x: number, y: number, time: number, width: number, canPrev: boolean, canNext: boolean): ReaderSwipe {
  if (s.axis === 'vertical') return s;
  let axis = s.axis;
  if (axis === 'pending') {
    const dx = Math.abs(x - s.startX), dy = Math.abs(y - s.startY);
    if (Math.max(dx, dy) < INTENT_PX) return s;
    if (dx <= dy) return { ...s, axis: 'vertical' };
    axis = 'horizontal';
  }
  const delta = x - s.lastX, elapsed = Math.max(1, time - s.lastTime);
  return { ...s, axis, lastX: x, lastTime: time, velocity: delta * 1000 / elapsed,
    offset: follow(s.offset, delta, canPrev, canNext, width) };
}
export function endSwipe(s: ReaderSwipe, time: number, width: number, canPrev: boolean, canNext: boolean): number {
  if (s.axis !== 'horizontal') return 0;
  const velocity = time - s.lastTime > FLING_MAX_AGE_MS ? 0 : s.velocity;
  return settle(s.offset, velocity, canPrev, canNext, width, FLING_PX_PER_SEC);
}
