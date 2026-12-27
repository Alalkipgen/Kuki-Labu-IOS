<script lang="ts">
  import { onDestroy } from 'svelte';
  import { group, type HistoryDay } from '../../domain/historyDays.ts';
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { historyState } from '../../state/history.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';
  import Icon from '../components/Icon.svelte';

  let now = $state(Date.now());
  const timer = setInterval(() => { now = Date.now(); }, 60000);
  onDestroy(() => clearInterval(timer));
  const starts = $derived.by(() => {
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    return { today: today.getTime(), yesterday: yesterday.getTime() };
  });
  const groups = $derived(group(historyState.rows, starts.today, starts.yesterday));
  const digits = $derived(String(Math.max(1, ...historyState.rows.map((row) => row.number))).length);
  const labels: Record<HistoryDay, string> = { TODAY: strings.history_today, YESTERDAY: strings.history_yesterday, EARLIER: strings.history_earlier };
  const summary = (bookId: string, number: number) => corpus.summaries.find((item) => item.bookId === bookId && item.number === number);
  const bookTitle = (id: string): string => corpus.books.find((item) => item.id === id)?.title ?? id;
  const missing = (bookId: string, number: number) => formatString('reader_not_found', bookId, number);
  const removeLabel = (bookId: string, number: number) => formatString('web_history_remove', `${bookId} ${number}`);
</script>

<div class="history">
  {#if historyState.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  {#if historyState.ready && !historyState.rows.length}
    <div class="empty panel"><span class="ring" aria-hidden="true"><Icon name="history" /></span><h2>{strings.history_empty_title}</h2><p>{strings.history_empty_body}</p></div>
  {/if}
  {#each groups as bucket, index (bucket.day)}
    <section>
      <div class="head"><h2>{labels[bucket.day]}</h2>
        {#if index === 0}<button type="button" class="clear" disabled={historyState.busy} onclick={() => historyState.clear()}>{strings.history_clear}</button>{/if}
      </div>
      <ul class="rows panel" style:--digits={digits}>
        {#each bucket.items.map((row) => ({ row, item: summary(row.bookId, row.number) })) as { row, item } (`${row.bookId}:${row.number}`)}
          <li>
            {#if item}<HymnRow bookId={row.bookId} number={row.number} title={display(item.title)}><span class="sub">{bookTitle(row.bookId)}</span></HymnRow>
            {:else}<span class="missing">{missing(row.bookId, row.number)}</span>{/if}
            <button type="button" class="icon" aria-label={removeLabel(row.bookId, row.number)} disabled={historyState.busy} onclick={() => historyState.remove(row)}><Icon name="close" /></button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
  {#if historyState.undoRows}<div class="undo glass" role="status"><span>{strings.history_cleared}</span><button type="button" disabled={historyState.busy} onclick={() => historyState.undo()}>{strings.undo}</button></div>{/if}
</div>

<style>
  .head { display: flex; align-items: center; justify-content: space-between; margin: 6px 4px 6px 8px; }
  h2 { margin: 0; color: var(--kl-on-surface-variant); font-size: 0.75rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; }
  section + section { margin-top: 14px; }
  .clear { min-width: 44px; min-height: 44px; padding: 0 10px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-size: 0.875rem; font-weight: 600; touch-action: manipulation; }
  li { display: flex; align-items: center; } li > :global(a), li > span { flex: 1; min-width: 0; }
  .sub { color: var(--kl-on-surface-variant); font-size: 0.875rem; }
  .missing { padding: 14px; color: var(--kl-on-surface-variant); }
  .icon { display: flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; margin-inline-end: 4px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--kl-on-surface-variant); touch-action: manipulation; }
  .icon :global(svg) { width: 20px; height: 20px; }
  button:disabled { opacity: 0.45; }
  .empty { display: flex; flex-direction: column; align-items: center; padding: 28px 20px 24px; text-align: center; }
  .ring { display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 50%; background: var(--kl-accent-soft); color: var(--kl-accent); }
  .ring :global(svg) { width: 30px; height: 30px; }
  .empty h2 { margin: 16px 0 6px; color: var(--kl-on-surface); font-size: 1.1875rem; letter-spacing: 0; text-transform: none; } .empty p { margin: 0; color: var(--kl-on-surface-variant); }
  .undo { position: sticky; bottom: var(--kl-dock-room, 0px); z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; padding: 4px 6px 4px 16px; border-radius: 999px; }
  .undo button { min-width: 44px; min-height: 44px; padding: 0 14px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; font-weight: 600; }
</style>
