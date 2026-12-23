// Saved UI state receives its persistence adapter from the composition root.
import type { EntryKey } from '../models/hymn.ts';
import type { SavedAdapter, SavedRows, SavedUndo } from '../models/saved.ts';
class SavedState {
  rows = $state.raw<SavedRows>({ favourites: [], collections: [], items: [] });
  ready = $state(false); busy = $state(false); failed = $state(false); undoValue = $state.raw<SavedUndo | null>(null);
  #adapter: SavedAdapter | null = null;
  async connect(adapter: SavedAdapter): Promise<void> {
    this.#adapter = adapter;
    try { this.rows = await adapter.read(); this.ready = true; this.failed = false; }
    catch { this.failed = true; }
  }
  unavailable(): void { this.failed = true; }
  async refresh(): Promise<void> {
    if (!this.#adapter) return;
    try { this.rows = await this.#adapter.read(); this.undoValue = null; this.ready = true; this.failed = false; }
    catch { this.failed = true; }
  }
  contains(key: EntryKey): boolean { return this.rows.favourites.some((item) => item.bookId === key.bookId && item.number === key.number); }
  async #run<T>(action: (adapter: SavedAdapter) => Promise<T>, apply?: (value: T) => void): Promise<T | undefined> {
    if (this.busy || !this.#adapter || !this.ready) return undefined;
    this.busy = true;
    try { const value = await action(this.#adapter); apply?.(value);
      try { this.rows = await this.#adapter.read(); this.failed = false; } catch { this.failed = true; }
      return value; }
    catch { this.failed = true; return undefined; }
    finally { this.busy = false; }
  }
  async toggle(key: EntryKey): Promise<void> {
    if (this.contains(key)) await this.#run((a) => a.remove(key), (undo) => { this.undoValue = undo; });
    else await this.#run((a) => a.add(key), () => { this.undoValue = null; });
  }
  async create(name: string): Promise<number | null | undefined> { return this.#run((a) => a.create(name), () => { this.undoValue = null; }); }
  async rename(id: number, name: string): Promise<boolean | undefined> { return this.#run((a) => a.rename(id, name), () => { this.undoValue = null; }); }
  async deleteCollection(id: number): Promise<boolean> { const result = await this.#run((a) => a.deleteCollection(id), (undo) => { this.undoValue = undo; }); return result != null; }
  async addTo(id: number, key: EntryKey): Promise<void> { await this.#run((a) => a.addTo(id, key), () => { this.undoValue = null; }); }
  async removeFrom(id: number, key: EntryKey): Promise<void> { await this.#run((a) => a.removeFrom(id, key), (undo) => { this.undoValue = undo; }); }
  async undo(): Promise<void> {
    const previous = this.undoValue; if (!previous) return;
    await this.#run((a) => a.undo(previous), () => { this.undoValue = null; });
  }
}
export const saved = new SavedState();
