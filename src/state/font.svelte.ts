// The reading font: the stored preset, and the download of a newly chosen one (W-128).
import { fontPreset, type FontPreset } from '../models/fonts.ts';

export interface FontPort {
  read: () => Promise<unknown>;
  save: (preset: FontPreset) => Promise<void>;
  load: (preset: FontPreset, progress: (done: number) => void) => Promise<void>;
  use: (preset: FontPreset) => void;
}

export class Fonts {
  preset = $state<FontPreset>('INTER');
  pending = $state<FontPreset | null>(null);
  done = $state(0);
  failed = $state(false);
  #port: FontPort | null = null;
  // Only the newest choice or restore applies, however the downloads finish.
  #turn = 0;
  #settle: () => void = () => {};
  // Settles once the stored font is applied or cannot be; the reader waits for it briefly.
  readonly ready = new Promise<void>((resolve) => { this.#settle = resolve; });

  connect(port: FontPort): Promise<void> {
    this.#port = port;
    return this.restore();
  }
  unavailable(): void { this.#settle(); }

  // Draws the stored font: at start, and after a backup is restored. Offline without a cached
  // copy, Inter stands in and the stored choice is kept.
  async restore(): Promise<void> {
    const port = this.#port;
    if (!port) return;
    const turn = ++this.#turn;
    this.pending = null;
    this.failed = false;
    try {
      const preset = fontPreset(await port.read());
      if (turn !== this.#turn) return;
      this.preset = preset;
      await port.load(preset, () => {});
      if (turn === this.#turn) port.use(preset);
    } catch {
      if (turn === this.#turn) port.use('INTER');
    } finally {
      this.#settle();
    }
  }

  // Downloads, saves and applies a choice; on failure the current font stays.
  async pick(preset: FontPreset): Promise<boolean> {
    const port = this.#port;
    if (!port) return false;
    const turn = ++this.#turn;
    this.pending = preset;
    this.done = 0;
    this.failed = false;
    try {
      await port.load(preset, (done) => { if (turn === this.#turn) this.done = done; });
      if (turn !== this.#turn) return false;
      await port.save(preset);
      if (turn !== this.#turn) return false;
      port.use(preset);
      this.preset = preset;
      this.pending = null;
      return true;
    } catch {
      if (turn === this.#turn) { this.pending = null; this.failed = true; }
      return false;
    }
  }
}

export const fonts = new Fonts();
