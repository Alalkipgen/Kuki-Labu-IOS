// The composition root supplies persistence; screens only read this local state.
import type { ReminderView } from '../data/backupReminder.ts';
type ReminderAdapter = { observe: () => Promise<ReminderView>; enable: (enabled: boolean) => Promise<ReminderView> };
class BackupReminder {
  enabled = $state(true);
  due = $state(false);
  ready = $state(false);
  busy = $state(false);
  failed = $state(false);
  #adapter: ReminderAdapter | null = null;
  #generation = 0;
  unavailable(): void { this.failed = true; }
  connect(adapter: ReminderAdapter): void { this.#adapter = adapter; void this.refresh(); }
  async refresh(): Promise<void> {
    if (!this.#adapter) return;
    const generation = ++this.#generation;
    try {
      const view = await this.#adapter.observe();
      if (generation === this.#generation) { this.enabled = view.enabled; this.due = view.due; this.ready = true; this.failed = false; }
    } catch { if (generation === this.#generation) this.failed = true; }
  }
  async setEnabled(enabled: boolean): Promise<void> {
    if (!this.#adapter || this.busy) return;
    this.busy = true; ++this.#generation;
    try { const view = await this.#adapter.enable(enabled); this.enabled = view.enabled; this.due = view.due; this.failed = false; }
    catch { this.failed = true; } finally { this.busy = false; }
  }
}
export const backupReminder = new BackupReminder();
