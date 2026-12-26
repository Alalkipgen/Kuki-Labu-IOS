import { record, remove } from '../domain/recentSearches.ts';

type Change = (items: string[]) => string[];
class RecentSearches {
  items = $state.raw<string[]>([]);
  failed = $state(false);
  #loaded = false;
  #pending: Change[] = [];
  #save: ((items: readonly string[]) => Promise<void>) | null = null;
  #queue = Promise.resolve();
  connect(initial: Promise<string[]>, save: (items: readonly string[]) => Promise<void>): void {
    this.#save = save;
    void initial.then((items) => {
      const pending = this.#pending;
      this.#pending = [];
      this.items = pending.reduce((current, change) => change(current), items);
      this.#loaded = true;
      this.failed = false;
      if (pending.length) this.#persist(this.items);
    }).catch(() => { this.failed = true; });
  }
  unavailable(): void { this.failed = true; }
  remember(query: string): void { this.#apply((items) => record(items, query)); }
  remove(query: string): void { this.#apply((items) => remove(items, query)); }
  clear(): void { this.#apply(() => []); }
  #apply(change: Change): void {
    this.items = change(this.items);
    if (this.#loaded) this.#persist(this.items); else this.#pending.push(change);
  }
  #persist(items: string[]): void {
    const save = this.#save;
    if (save) this.#queue = this.#queue.then(() => save(items)).then(() => { this.failed = false; })
      .catch(() => { this.failed = true; });
  }
}
export const recentSearches = new RecentSearches();
