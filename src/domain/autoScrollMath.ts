// Auto-scroll math: Android timing and per-book song settings (W-4).
import { trimKotlin } from './normalize.ts';
import { parseTextSize } from './readingFormat.ts';
export const MIN_DURATION_SEC = 30, MAX_DURATION_SEC = 600, DEFAULT_DURATION_SEC = 150;
export const DURATION_STEP_SEC = 10, MAX_SAVED_SONGS = 200;
export const DELAY_OPTIONS_SEC = [0, 5, 10, 15], SPEED_PRESETS = [0.75, 1, 1.25, 1.5];
export const REDUCED_MOTION_JUMP_LINES = 3, MIN_SETLIST_ADVANCE_SEC = 5, MAX_SETLIST_ADVANCE_SEC = 120;
const f = Math.fround;
const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));
export const clampDurationSec = (n: number): number => clamp(n, MIN_DURATION_SEC, MAX_DURATION_SEC);
export const clampDelaySec = (n: number): number => clamp(n, 0, 30);
export function reducedMotionJump(owed: number, jump: number): number {
  owed = f(owed); jump = f(jump); return owed > 0 && owed >= jump ? owed : 0;
}
export function setlistAdvanceHoldSec(viewport: number, speed: number): number {
  viewport = f(viewport); speed = f(speed);
  if (speed <= 0 || viewport <= 0) return MIN_SETLIST_ADVANCE_SEC;
  const ratio = f(viewport / speed);
  return clamp(Number.isNaN(ratio) ? 0 : Math.floor(ratio + 0.5), MIN_SETLIST_ADVANCE_SEC, MAX_SETLIST_ADVANCE_SEC);
}
export function snapDurationSec(seconds: number): number {
  return clampDurationSec((Math.floor(((seconds + 5) | 0) / 10) * 10) | 0);
}
export function pixelsPerSecond(pixels: number, duration: number, speed = 1): number {
  pixels = f(pixels); speed = f(speed);
  if (pixels <= 0) return 0;
  return f(f(pixels / f(clampDurationSec(duration))) * clamp(speed, 0.5, 2.5));
}
export function formatDuration(seconds: number): string {
  const value = Math.max(seconds, 0);
  return `${Math.trunc(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
export function remainingSec(duration: number, progress: number): number {
  const left = f(f(clampDurationSec(duration)) * f(1 - clamp(f(progress), 0, 1)));
  const result = Math.ceil(f(left - f(1e-3)));
  return Number.isNaN(result) ? 0 : Math.max(0, Math.min(2147483647, result));
}
export const songKey = (bookId: string, number: number): string => `${bookId}:${number}`;
export function parsePerSongDurations(raw: string | null): Map<string, number> {
  const result = new Map<string, number>();
  if (raw === null || !trimKotlin(raw)) return result;
  for (const line of raw.split(/\r\n|\n|\r/)) {
    const index = line.lastIndexOf('=');
    if (index <= 0 || index === line.length - 1) continue;
    const key = trimKotlin(line.slice(0, index));
    const seconds = parseTextSize(line.slice(index + 1), -2147483648, 2147483647);
    if (key && seconds !== null) result.set(key, clampDurationSec(seconds));
  }
  return result;
}
export function withoutSong(values: ReadonlyMap<string, number>, key: string): Map<string, number> {
  return new Map([...values].filter(([song]) => song !== key));
}
export function serializePerSongDurations(values: ReadonlyMap<string, number>): string {
  return [...values].slice(-MAX_SAVED_SONGS).map(([key, value]) => `${key}=${clampDurationSec(value)}`).join('\n');
}
