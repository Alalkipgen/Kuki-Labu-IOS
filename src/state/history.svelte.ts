import type { EntryKey } from '../models/hymn.ts';
import type { HistoryAdapter, HistoryRow } from '../models/history.ts';
class HistoryState {
  rows = $state.raw<HistoryRow[]>([]); ready = $state(false); busy = $state(false); failed = $state(false);
  undoRows = $state.raw<HistoryRow[] | null>(null);
  #adapter: HistoryAdapter | null = null;
  #pending: EntryKey[] = [];
  async connect(adapter: HistoryAdapter): Promise<void> {
    this.#adapter = adapter;
    try { this.rows = await adapter.read(); this.ready = true; this.failed = false; void this.#flush(); }
    catch { this.failed = true; }
  }
  unavailable(): void { this.failed = true; }
  async refresh(): Promise<void> {
    if (!this.#adapter) return;
    try { this.rows = await this.#adapter.read(); this.undoRows = null; this.ready = true; this.failed = false; }
    catch { this.failed = true; }
  }
  record(key: EntryKey): void { this.#pending.push(key); void this.#flush(); }
  async #flush(): Promise<void> {
    if (!this.#adapter || !this.ready || this.busy || !this.#pending.length) return;
    this.busy = true;
    try {
      while (this.#pending.length) await this.#adapter.record(this.#pending.shift()!);
      this.rows = await this.#adapter.read(); this.failed = false;
    } catch { this.failed = true; }
    finally { this.busy = false; if (this.#pending.length) void this.#flush(); }
  }
  async clear(): Promise<void> {
    if (!this.#adapter || !this.ready || this.busy) return;
    this.busy = true;
    try { this.undoRows = await this.#adapter.clear(); this.rows = await this.#adapter.read(); this.failed = false; }
    catch { this.failed = true; } finally { this.busy = false; void this.#flush(); }
  }
  async undo(): Promise<void> {
    if (!this.#adapter || !this.undoRows || this.busy) return;
    this.busy = true;
    try { await this.#adapter.restore(this.undoRows); this.undoRows = null; this.rows = await this.#adapter.read(); this.failed = false; }
    catch { this.failed = true; } finally { this.busy = false; void this.#flush(); }
  }
  async remove(key: EntryKey): Promise<void> {
    if (!this.#adapter || this.busy) return;
    this.busy = true;
    try { await this.#adapter.remove(key); this.rows = await this.#adapter.read(); this.failed = false; }
    catch { this.failed = true; } finally { this.busy = false; void this.#flush(); }
  }
}
export const historyState = new HistoryState();
