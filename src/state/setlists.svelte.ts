import { encode, parse, MAX_TEXT_CHARS } from '../domain/setlistShare.ts';
import type { EntryKey } from '../models/hymn.ts';
import type { SetlistRows, SetlistsAdapter } from '../models/setlists.ts';
class SetlistsState {
  rows = $state.raw<SetlistRows>({ lists: [], items: [] }); ready = $state(false); busy = $state(false); failed = $state(false);
  #adapter: SetlistsAdapter | null = null;
  async connect(adapter: SetlistsAdapter): Promise<void> {
    this.#adapter = adapter;
    try { this.rows = await adapter.read(); this.ready = true; this.failed = false; } catch { this.failed = true; }
  }
  unavailable(): void { this.failed = true; }
  async refresh(): Promise<void> {
    if (!this.#adapter) return;
    try { this.rows = await this.#adapter.read();  this.ready = true; this.failed = false; }
    catch { this.failed = true; }
  }
  async #run<T>(action: (adapter: SetlistsAdapter) => Promise<T>): Promise<T | undefined> {
    if (!this.#adapter || !this.ready || this.busy) return;
    this.busy = true;
    try { const result = await action(this.#adapter); this.rows = await this.#adapter.read(); this.failed = false; return result; }
    catch { this.failed = true; } finally { this.busy = false; }
  }
  async importText(text: string): Promise<{ kind: 'ok'; name: string; keys: EntryKey[] } | { kind: 'notASetlist' | 'tooLarge' | 'failed' }> {
    const result = parse(text); if (result.kind !== 'ok') return result;
    const id = await this.#run((adapter) => adapter.importList(result.name, result.keys));
    return id === undefined ? { kind: 'failed' } : result;
  }
  async importFile(file: File): Promise<Awaited<ReturnType<SetlistsState['importText']>>> {
    if (file.size > MAX_TEXT_CHARS * 4) return { kind: 'tooLarge' };
    try { return await this.importText(await file.text()); } catch { return { kind: 'failed' }; }
  }
  async share(id: number): Promise<boolean> {
    const list = this.rows.lists.find((row) => row.id === id);
    if (!list || !this.#adapter) return false;
    try { await this.#adapter.share(encode(list.name, this.rows.items.filter((row) => row.setlistId === id))); return true; }
    catch { return false; }
  }
  create(name: string): Promise<number | null | undefined> { return this.#run((a) => a.create(name)); }
  rename(id: number, name: string): Promise<void | undefined> { return this.#run((a) => a.rename(id, name)); }
  remove(id: number): Promise<void | undefined> { return this.#run((a) => a.remove(id)); }
  add(id: number, key: EntryKey): Promise<void | undefined> { return this.#run((a) => a.add(id, key)); }
  removeEntry(id: number, key: EntryKey): Promise<void | undefined> { return this.#run((a) => a.removeEntry(id, key)); }
  move(id: number, from: number, to: number): Promise<void | undefined> { return this.#run((a) => a.move(id, from, to)); }
}
export const setlists = new SetlistsState();
