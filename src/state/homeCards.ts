// Show & hide's Home switches (W-69). Every change is kept: each is written in turn through the
// look's one-transaction patch, so a quick second toggle (the same switch or the other one) is
// never dropped while the first is still saving, and the look is drawn in the order they were made.
export type HomeCardKey = 'showHymnOfDay' | 'showContinueCard';
export type HomeCardPatch = Partial<Record<HomeCardKey, boolean>>;

export function homeCardWriter(patch: (change: HomeCardPatch) => Promise<void>,
  settled: (key: HomeCardKey, ok: boolean, idle: boolean) => void): (key: HomeCardKey, value: boolean) => Promise<boolean> {
  let queue: Promise<unknown> = Promise.resolve();
  const waiting: Record<HomeCardKey, number> = { showHymnOfDay: 0, showContinueCard: 0 };
  return (key, value) => {
    waiting[key] += 1;
    const run = queue.then(() => patch({ [key]: value })).then(() => true, () => false)
      .then((ok) => { waiting[key] -= 1; settled(key, ok, waiting[key] === 0); return ok; });
    queue = run;
    return run;
  };
}
