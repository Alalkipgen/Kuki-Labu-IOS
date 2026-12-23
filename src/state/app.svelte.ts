// App state the screens read (docs/ARCHITECTURE.md §2); main.ts feeds it from data/ and platform/.
import type { Browser, DisplayMode } from '../platform/env.ts';

class AppState {
  // Set by main.ts before the first screen mounts (docs/DESIGN.md §8).
  mode = $state<DisplayMode>('browser');
  browser = $state<Browser>('safari');
  // The address to open in Safari, and how to copy it.
  link = $state('');
  copyLink: () => Promise<boolean> = async () => false;
  openBook: (id: string) => void = () => {};
  updateReady = $state(false);
  #apply: () => void = () => {};

  // A newer app version is waiting; apply() lets it take over and reloads.
  offerUpdate(apply: () => void): void {
    this.#apply = apply;
    this.updateReady = true;
  }

  applyUpdate(): void {
    this.updateReady = false;
    this.#apply();
  }
}

export const app = new AppState();
