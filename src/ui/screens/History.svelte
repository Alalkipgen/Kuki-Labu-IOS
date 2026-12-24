<script lang="ts">
  import { onDestroy } from 'svelte';
  import { group, type HistoryDay } from '../../domain/historyDays.ts';
  import { display } from '../../domain/titleCase.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { historyState } from '../../state/history.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import HymnRow from '../components/HymnRow.svelte';

  let { onback }: { onback: () => void } = $props();
  let now = $state(Date.now());
  const timer = setInterval(() => { now = Date.now(); }, 60000);
  onDestroy(() => clearInterval(timer));
  const starts = $derived.by(() => {
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    return { today: today.getTime(), yesterday: yesterday.getTime() };
  });
  const groups = $derived(group(historyState.rows, starts.today, starts.yesterday));
  const labels: Record<HistoryDay, string> = { TODAY: strings.history_today, YESTERDAY: strings.history_yesterday, EARLIER: strings.history_earlier };
  const summary = (bookId: string, number: number) => corpus.summaries.find((item) => item.bookId === bookId && item.number === number);
  const missing = (bookId: string, number: number) => formatString('reader_not_found', bookId, number);
  const removeLabel = (bookId: string, number: number) => formatString('web_history_remove', `${bookId} ${number}`);
</script>

<div class="history">
  <header><button type="button" onclick={onback}>{strings.settings_back}</button><h1>{strings.history_title}</h1></header>
  {#if historyState.failed}<p role="alert">{strings.web_saved_failed}</p>{/if}
  {#if historyState.rows.length}<button type="button" disabled={historyState.busy} onclick={() => historyState.clear()}>{strings.history_clear}</button>{/if}
  {#if historyState.undoRows}<div class="undo" role="status"><span>{strings.history_cleared}</span><button type="button" disabled={historyState.busy} onclick={() => historyState.undo()}>{strings.undo}</button></div>{/if}
  {#if historyState.ready && !historyState.rows.length}<h2>{strings.history_empty_title}</h2><p>{strings.history_empty_body}</p>{/if}
  {#each groups as bucket (bucket.day)}
    <section><h2>{labels[bucket.day]}</h2><ul>
      {#each bucket.items as row (`${row.bookId}:${row.number}`)}
        {@const item = summary(row.bookId, row.number)}
        <li>
          {#if item}<HymnRow bookId={row.bookId} number={row.number} title={display(item.title)}><span>{row.bookId}</span></HymnRow>
          {:else}<span>{missing(row.bookId, row.number)}</span>{/if}
          <button type="button" aria-label={removeLabel(row.bookId, row.number)} disabled={historyState.busy} onclick={() => historyState.remove(row)}>−</button>
        </li>
      {/each}
    </ul></section>
  {/each}
</div>

<style>
  .history { height: 100%; box-sizing: border-box; overflow-y: auto; padding: calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 88px) calc(env(safe-area-inset-left) + 16px); }
  header, li, .undo { display: flex; align-items: center; gap: 8px; } h1 { margin: 0; font-size: 28px; } h2 { font-size: 18px; }
  button { min-height: 44px; min-width: 44px; border: 0; border-radius: var(--kl-radius-badge); color: var(--kl-accent); background: transparent; font: inherit; touch-action: manipulation; }
  button:disabled { opacity: .45; } ul { list-style: none; padding: 0; } li { border-bottom: 1px solid var(--kl-card-border); } li :global(a), li > span { flex: 1; min-width: 0; }
  .undo { position: sticky; bottom: var(--kl-dock-room, 0px); z-index: 2; background: var(--kl-card-bg); padding: 4px 8px; }
</style>
