// App state the screens read (docs/ARCHITECTURE.md §2); main.ts feeds it from data/ and platform/.
class AppState {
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
