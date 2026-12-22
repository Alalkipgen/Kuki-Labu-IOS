// Page swipe: preserve Android Float32 gesture thresholds (W-4).
export const COMMIT_FRACTION = Math.fround(0.35);
export const RESISTANCE = Math.fround(0.3);
export const MAX_STRETCH = Math.fround(0.12);
const f = Math.fround;
export function follow(offset: number, delta: number, canPrev: boolean, canNext: boolean, width: number): number {
  offset = f(offset); delta = f(delta); width = f(width);
  const next = f(offset + delta), allowed = next < 0 ? canNext : canPrev;
  if (allowed || next === 0) return next;
  const towardCentre = Math.abs(next) < Math.abs(offset);
  const stretched = towardCentre ? next : f(offset + f(delta * RESISTANCE));
  const limit = f(width * MAX_STRETCH);
  if (-limit > limit) throw new RangeError('Invalid swipe width');
  return stretched < -limit ? -limit : stretched > limit ? limit : stretched;
}
export function settle(offset: number, velocity: number, canPrev: boolean, canNext: boolean, width: number, flingSpeed: number): number {
  offset = f(offset); velocity = f(velocity); width = f(width); flingSpeed = f(flingSpeed);
  if (offset === 0 || width <= 0) return 0;
  const far = Math.abs(offset) >= f(width * COMMIT_FRACTION);
  const flung = Math.abs(velocity) >= flingSpeed && Math.sign(velocity) === Math.sign(offset);
  if (!far && !flung) return 0;
  return offset < 0 ? (canNext ? 1 : 0) : (canPrev ? -1 : 0);
}
