<script lang="ts">
  // number-jump (docs/DESIGN.md §5): pick a book (chip or swipe), tap the number, check the title,
  // open. The iOS keyboard never opens; the typed number stays when the book changes.
  import { corpus } from '../../state/corpus.svelte.ts';
  import { padView, stepBook, typeDigit } from '../../state/numberPad.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import BookBar from './BookBar.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';

  interface Props { initialBook: string; onopen: (bookId: string, number: number) => void }
  let { initialBook, onopen }: Props = $props();

  let bookId = $derived(initialBook);
  let input = $state('');
  const view = $derived(padView(corpus.summaries, bookId, input));
  const book = $derived(corpus.books.find((item) => item.id === bookId));
  const meta = $derived(view.number === null ? '' : formatString('jump_preview_meta', book?.title ?? '', view.number));
  const missing = $derived(view.number === null ? '' : formatString('jump_no_hymn', view.number));

  // A sideways drag of 56 px, or a quick flick, moves to the next book; a key under it is not typed.
  let start: { x: number; time: number } | null = null;
  let dragged = false;
  function down(event: PointerEvent): void {
    start = { x: event.clientX, time: event.timeStamp };
    dragged = false;
  }
  function up(event: PointerEvent): void {
    if (!start) return;
    const dx = event.clientX - start.x;
    const speed = Math.abs(dx) / Math.max(1, event.timeStamp - start.time);
    start = null;
    dragged = Math.abs(dx) > 10;
    if (Math.abs(dx) < 56 && !(dragged && speed >= 0.6)) return;
    bookId = stepBook(corpus.books.map((item) => item.id), bookId, dx < 0 ? 1 : -1);
  }

  // Holding delete clears the number.
  let held: ReturnType<typeof setTimeout> | undefined;
  let cleared = false;
  function hold(): void {
    cleared = false;
    held = setTimeout(() => { input = ''; cleared = true; }, 500);
  }
  const release = () => clearTimeout(held);

  function type(digit: number): void {
    if (!dragged) input = typeDigit(input, digit, view.maxDigits);
  }
  function erase(): void {
    if (!dragged && !cleared) input = input.slice(0, -1);
    cleared = false;
  }
</script>

<div class="pad" role="group" aria-label={strings.jump_number_title} onpointerdown={down} onpointerup={up} onpointercancel={() => (start = null)}>
  {#if corpus.books.length > 1}
    <BookBar books={corpus.books} selected={bookId} onselect={(id) => (bookId = id)} />
  {/if}
  <p class={['typed', { empty: !input }]} aria-hidden={!input}>{input || 0}</p>
  <div class="preview" aria-live="polite">
    {#if view.number === null}
      <p>{strings.jump_hint}</p>
    {:else if view.title !== null}
      <p class="title">{view.title}</p>
      <p>{meta}</p>
    {:else}
      <p class="missing">{missing}</p>
    {/if}
  </div>
  <div class="keys">
    {#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as digit (digit)}
      <button type="button" onclick={() => type(digit)}>{digit}</button>
    {/each}
    <span></span>
    <button type="button" onclick={() => type(0)}>0</button>
    <button type="button" aria-label={strings.jump_backspace} onclick={erase} onpointerdown={hold} onpointerup={release}
      onpointerleave={release} onpointercancel={release} oncontextmenu={(event) => event.preventDefault()}>
      <Icon name="backspace" />
    </button>
  </div>
  <div class="open">
    <Button disabled={view.title === null} onclick={() => view.number !== null && onopen(bookId, view.number)}>{strings.jump_open}</Button>
  </div>
</div>

<style>
  .pad {
    margin-top: 12px;
    touch-action: pan-y;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  p {
    margin: 0;
  }
  .typed {
    padding: 12px 0 2px;
    font-size: 3rem;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .typed.empty {
    opacity: 0.3;
  }
  .preview {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 56px;
    margin-bottom: 12px;
    text-align: center;
    color: var(--kl-on-surface-variant);
    font-size: 0.875rem;
  }
  .title {
    overflow: hidden;
    color: var(--kl-on-surface);
    font-size: 1.0625rem;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .missing {
    color: var(--kl-error);
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 14px;
  }
  .keys button {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 54px;
    border: var(--kl-card-border-width) solid var(--kl-card-border);
    border-radius: 18px;
    background: var(--kl-card-bg);
    color: var(--kl-on-surface);
    font: inherit;
    font-size: 1.5rem;
    touch-action: manipulation;
  }
  @media (max-height: 699px) {
    .keys button {
      height: 48px;
    }
  }
  .open :global(button) {
    width: 100%;
  }
</style>
