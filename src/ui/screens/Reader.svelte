<script lang="ts">
  // Reader: load full text only on demand; discard late results when the route changes.
  import { state as runState } from '../../domain/setlistRun.ts';
  import { setlists } from '../../state/setlists.svelte.ts';
  import { songKey } from '../../domain/autoScrollMath.ts';
  import { onDestroy } from 'svelte';
  import { readerTintCardFill } from '../../models/readerBackground.ts';
  import type { ReaderAdapter } from '../../models/readerAdapter.ts';
  import { startSwipe, moveSwipe, endSwipe, type ReaderSwipe } from '../../state/readerSwipe.ts';
  import { readerBadgeForPage, readerSplitBadgeForTint } from '../../models/readerBadge.ts';
  import { readerChorusFrame, readerLayoutBackground } from '../../models/readerLayoutBackground.ts';
  import type { HymnEntry } from '../../models/hymn.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { neighbours } from '../../state/library.ts';
  import { readerTypography } from '../../models/readingTypography.ts';
  import { foldedChorusPreview, reading } from '../../state/reading.ts';
  import { router } from '../../state/router.svelte.ts';
  import { saved } from '../../state/saved.svelte.ts';
  import { historyState } from '../../state/history.svelte.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import { editorStart, importedSheet, readerChords } from '../../state/chords.ts';
  import { fileName, hasChords, outOfDate, write } from '../../domain/chordSheet.ts';
  import type { EntryKey } from '../../models/hymn.ts';
  import { forHymn, type Hymn } from '../../domain/chordPro.ts';
  import ChordEditor from '../components/ChordEditor.svelte';
  import LyricCardSheet from '../share/LyricCardSheet.svelte';
  import { sections as shareSections } from '../../domain/shareText.ts';
  import { display as chordName } from '../../domain/chordPalette.ts';
  import LyricLine from '../components/LyricLine.svelte';
  import Icon from '../components/Icon.svelte';
  import AutoScroll from '../components/AutoScroll.svelte';
  import NumberPad from '../components/NumberPad.svelte';
  import Sheet from '../components/Sheet.svelte';

  let { bookId, number, setlistId, adapter, focus = $bindable(false), readerScroll }: {
    bookId: string; number: number; setlistId: number | null; adapter: ReaderAdapter; focus?: boolean; readerScroll?: HTMLElement;
  } = $props();
  let entry = $state.raw<HymnEntry | null>(null);
  let status = $state<'loading' | 'ready' | 'failed'>('loading');
  let expanded = $state<number[]>([]);
  let pad = $state(false);
  let focusWake = $state(0), focusDim = $state(false);
  $effect(() => {
    focusWake;
    focusDim = false;
    if (focus) {
      const timer = setTimeout(() => { focusDim = true; }, 3000);
      return () => clearTimeout(timer);
    }
  });
  onDestroy(() => { focus = false; });
  function toggleFocus(event: MouseEvent): void {
    if (!(event.target instanceof Element) || event.target.closest('button, a, input, select, textarea')) return;
    focus = !focus;
  }
  let layout = $state('CARDED');
  const centered = $derived(layout === 'CENTERED' || layout === 'STAGE_PRO');
  const emphasis = $derived(layout === 'SPOTIFY_FULL' || layout === 'STAGE_PRO');
  const minimal = $derived(layout === 'MINIMAL_ZEN');
  const manuscript = $derived(layout === 'MANUSCRIPT');
  const split = $derived(layout === 'SPLIT_CARDS' || layout === 'APPLE_GLOW');
  let splitFill = $state<string | undefined>(undefined);
  let chorusFrame = $state<{ color: string; width?: string } | null>(null);
  const editorial = $derived(layout === 'EDITORIAL_DROP');
  const badged = $derived(layout !== 'CARDED' && !minimal && !editorial);
  let badgePage = $state<{ fill: string; ink: string } | null>(null);
  let fullChorus = $state(true);
  let showSolfa = $state(true);
  let chordSource = $state.raw<{ show: boolean; sheet: string | null }>({ show: true, sheet: null });
  let chordBusy = $state(false);
  let typography = $state(readerTypography(null, null, null));
  const view = $derived(entry && reading(entry));
  const chords = $derived(entry && readerChords(entry.text, chordSource.sheet));
  const shownChords = $derived(chordSource.show ? chords?.hymn : undefined);
  const chordLabel = () => chords?.key ? formatString('reader_chip_chords_key', chordName(chords.key)) : strings.reader_chip_chords;
  async function toggleChords(): Promise<void> {
    if (chordBusy) return;
    chordBusy = true;
    const show = !chordSource.show;
    try { await adapter.saveShowChords(show); chordSource = { ...chordSource, show }; } catch { /* Keep the stored choice shown. */ } finally { chordBusy = false; }
  }
  let editing = $state.raw<ReturnType<typeof editorStart> | null>(null);
  let askReplace = $state(false);
  let chordNotice = $state.raw<{ text: string; alert?: boolean; undo?: () => void } | null>(null);
  let more = $state(false);
  let card = $state(false);
  const bookChords = $derived(entry !== null && forHymn(entry.text.verses, entry.text.chords, entry.text.chorus, entry.text.chorusChords) !== null);
  function editChords(replace = false): void {
    if (!entry) return;
    chordNotice = null;
    if (!replace && outOfDate(chordSource.sheet, entry.text.verses, entry.text.chorus)) { askReplace = true; return; }
    askReplace = false;
    editing = editorStart(entry.text, chordSource.sheet);
  }
  function shareOld(): void {
    if (!entry || !view || chordSource.sheet === null) return;
    // Called straight from the tap, so iOS keeps the user activation the share sheet needs.
    void adapter.shareChords(`{title: ${entry.number}. ${view.title}}\n${chordSource.sheet}`, fileName(entry.number, view.title))
      .catch(() => { askReplace = false; chordNotice = { text: strings.chords_share_failed, alert: true }; });
  }
  function shareChords(): void {
    if (!entry || !view || !chords) return;
    more = false;
    const title = `${entry.number}. ${view.title}`;
    void adapter.shareChords(write(chords.key, chords.hymn, title), fileName(entry.number, view.title))
      .catch(() => { chordNotice = { text: strings.chords_share_failed, alert: true }; });
  }
  async function importChords(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !entry) return;
    more = false; chordNotice = null;
    const target = entry, before = chordSource.sheet;
    const content = await adapter.readChordFile(file);
    if (entry !== target) return;
    const sheet = content === null ? null : importedSheet(content, target.text);
    if (sheet === null) { chordNotice = { text: content === null ? strings.chords_import_failed : strings.chords_import_mismatch, alert: true }; return; }
    if (!(await storeChords(sheet))) return;
    if (!chordSource.show) await toggleChords();
    const key: EntryKey = { bookId: target.bookId, number: target.number };
    chordNotice = { text: strings.chords_imported, undo: () => { chordNotice = null; if (entry === target) void storeChords(before, key); } };
  }
  async function storeChords(sheet: string | null, key: EntryKey = { bookId, number }): Promise<boolean> {
    chordSource = { ...chordSource, sheet };
    try { await adapter.saveChords(key, sheet); return true; }
    catch { chordNotice = { text: strings.web_settings_save_failed, alert: true }; return false; }
  }
  function chordsChanged(key: string | null, hymn: Hymn): void { void storeChords(hasChords(hymn) ? write(key, hymn) : null); }
  function chordsDone(): void { editing = null; if (!chordSource.show) void toggleChords(); }
  function deleteChords(): void {
    editing = null;
    void storeChords(null).then((done) => { if (done) chordNotice = { text: strings.chords_deleted, alert: false }; });
  }
  const book = $derived(corpus.books.find((item) => item.id === bookId));
  const ordinary = $derived(neighbours(corpus.summaries, bookId, number));
  const list = $derived(setlists.rows.lists.find((item) => item.id === setlistId));
  const run = $derived(runState(setlists.rows.items.filter((item) => item.setlistId === setlistId), { bookId, number }));
  const prev = $derived(list && run.current ? run.previous : ordinary[0] === null ? null : { bookId, number: ordinary[0] });
  const next = $derived(list && run.current ? run.next : ordinary[1] === null ? null : { bookId, number: ordinary[1] });
  const adjacent = $derived([prev?.number ?? null, next?.number ?? null]);
  let autoContinue = $state(false);
  $effect(() => { if (setlistId === null) autoContinue = false; });
  const runLabel = () => list ? formatString('reader_setlist_position', list.name, run.position + 1, run.total) : '';
  const verseLabel = (n: number) => formatString('reader_verse', n);
  const loadError = () => formatString('reader_load_failed', `${bookId} ${number}`);
  const numberLabel = () => formatString('reader_number_go_to', number);
  const prevLabel = () => list ? strings.reader_prev : adjacent[0] === null ? strings.reader_prev : formatString('reader_prev_number', adjacent[0]);
  const nextLabel = () => list ? strings.reader_setlist_next : adjacent[1] === null ? strings.reader_next : formatString('reader_next_number', adjacent[1]);
  function open(nextBook: string, nextNumber: number): void {
    pad = false; autoContinue = false;
    router.open(`/reader/${nextBook}/${nextNumber}`);
  }

  let gesture: ReaderSwipe | null = null, pointerId = -1;
  let swipeOffset = $state(0);
  let previewEntry = $state.raw<HymnEntry | null>(null);
  let previewSheet = $state.raw<string | null>(null);
  const previewChords = $derived(chordSource.show && previewEntry ? readerChords(previewEntry.text, previewSheet)?.hymn : undefined);
  const previewKey = $derived(swipeOffset < 0 ? next : swipeOffset > 0 ? prev : null);
  const preview = $derived(previewEntry && reading(previewEntry));
  $effect(() => {
    const candidate = previewKey;
    let live = true;
    previewEntry = null;
    if (candidate !== null) void Promise.all([adapter.readEntry(candidate), adapter.readChords(candidate)]).then(([value, own]) => {
      if (live) { previewSheet = own.sheet; previewEntry = value; }
    }).catch(() => {});
    return () => { live = false; };
  });
  function go(direction: number, continuous = false): void {
    const target = direction < 0 ? prev : next;
    if (target === null) return;
    autoContinue = continuous;
    if (readerScroll) readerScroll.scrollTop = 0;
    router.replace(`/reader/${target.bookId}/${target.number}${list ? `?setlist=${list.id}` : ''}`);
  }
  function pointerDown(event: PointerEvent): void {
    if (focus) focusWake++;
    if (event.clientX < 20 || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element) || event.target.closest('button, a, input, select, textarea, dialog')) return;
    pointerId = event.pointerId;
    gesture = startSwipe(event.clientX, event.clientY, event.timeStamp);
  }
  function pointerMove(event: PointerEvent): void {
    if (!gesture || event.pointerId !== pointerId) return;
    const width = readerScroll?.clientWidth ?? (event.currentTarget as HTMLElement).clientWidth;
    const wasPending = gesture.axis === 'pending';
    gesture = moveSwipe(gesture, event.clientX, event.clientY, event.timeStamp, width, adjacent[0] !== null, adjacent[1] !== null);
    if (gesture.axis === 'horizontal') {
      if (wasPending) { try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* Pointer may no longer be active. */ } }
      if (event.cancelable) event.preventDefault();
      swipeOffset = gesture.offset;
    }
  }
  function pointerEnd(event: PointerEvent, cancelled = false): void {
    if (!gesture || event.pointerId !== pointerId) return;
    const width = readerScroll?.clientWidth ?? (event.currentTarget as HTMLElement).clientWidth;
    const result = cancelled ? 0 : endSwipe(gesture, event.timeStamp, width, adjacent[0] !== null, adjacent[1] !== null);
    gesture = null; pointerId = -1; swipeOffset = 0;
    if (result) go(result);
  }

  $effect(() => adapter.startKeepAwake());

  $effect(() => {
    const key = { bookId, number };
    let active = true;
    status = 'loading'; entry = null; expanded = []; editing = null; askReplace = false; chordNotice = null; more = false; card = false;
    void Promise.all([adapter.readEntry(key), adapter.readFullChorus(), adapter.readSolfaSetting(), adapter.readTypography(), adapter.readBackground(), adapter.readLayout(), adapter.readChords(key)]).then(([value, full, solfa, format, background, storedLayout, own]) => {
      if (!active) return;
      fullChorus = full; showSolfa = solfa; chordSource = own; typography = format; layout = storedLayout; splitFill = background ? readerTintCardFill(background) : undefined; chorusFrame = readerChorusFrame(storedLayout, background); badgePage = storedLayout === 'SPLIT_CARDS' || storedLayout === 'APPLE_GLOW' ? readerSplitBadgeForTint(background) : readerBadgeForPage(storedLayout, background); adapter.onBackground(readerLayoutBackground(storedLayout, background)); entry = value; status = value ? 'ready' : 'failed'; if (value) historyState.record(key);
    }).catch(() => { if (active) status = 'failed'; });
    return () => { active = false; adapter.onBackground(null); };
  });
</script>

{#if status === 'loading'}
  <p class="notice" role="status">{strings.reader_loading}</p>
{:else if status === 'failed'}
  <p class="notice" role="alert">{loadError()}</p>
{:else if entry && view}
  <!-- Double-tap has explicit keyboard-accessible entry and exit buttons. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <article class={['page', { centered, emphasis, split, variant: layout !== 'CARDED' }]} style:--reader-split-fill={splitFill} style:--reader-chorus-frame={chorusFrame?.color} style:--reader-chorus-frame-width={chorusFrame?.width} style:--reader-verse-fill={badgePage?.fill} style:--reader-verse-ink={badgePage?.ink} style:--reader-verse-frame={badgePage ? 'transparent' : undefined} style:--reader-verse-frame-width={badgePage ? '0px' : undefined} style:--reader-verse-inner-cut={badgePage ? '5px' : undefined} onpointerdown={pointerDown} onpointermove={pointerMove} onpointerup={(event) => pointerEnd(event)} onpointercancel={(event) => pointerEnd(event, true)} ondblclick={toggleFocus} style:transform={swipeOffset ? `translateX(${swipeOffset}px)` : undefined} style:--reader-bottom={saved.undoValue?.kind === 'favourite' ? '240px' : '190px'} style:--reader-size={`${typography.size}px`} style:--reader-line={typography.lineHeight}>
    <header class="heading">
      <div class="meta"><button type="button" class="number" aria-label={numberLabel()} onclick={() => (pad = true)}>{number}</button>{#if book}<span>{book.title}</span>{/if}{#if showSolfa && view.solfa}<span class="solfa">{view.solfa}</span>{/if}</div>
      <h1>{view.title}</h1>
      {#if list && run.current}<p>{runLabel()}</p><button type="button" class="run-exit" onclick={() => router.back()}>{strings.reader_setlist_exit}</button>{/if}
      {#if view.meta}<p class="details">{view.meta}</p>{/if}
      <div class="chord-actions">
        {#if chords}<button type="button" class="chord-chip" aria-pressed={chordSource.show} disabled={chordBusy} onclick={toggleChords}>{chordLabel()}</button>{/if}
        <button type="button" class="chord-edit" onclick={() => editChords()}>{chords ? strings.reader_edit_chords : strings.reader_add_chords}</button>
        <button type="button" class="more" aria-label={strings.reader_more_options} aria-haspopup="dialog" onclick={() => (more = true)}>⋮</button>
      </div>
      {#if chordNotice}
        <p class="details" role={chordNotice.alert ? 'alert' : 'status'}>{chordNotice.text}</p>
        {#if chordNotice.undo}<button type="button" class="chord-undo" onclick={chordNotice.undo}>{strings.undo}</button>{/if}
      {/if}
    </header>
    {#each view.verses as verse, index}
      <section class="verse" aria-label={verseLabel(index + 1)}>
        {#if editorial}
          <div class="editorial-verse"><span aria-hidden="true" class="editorial-number">{index + 1}</span>
            <div class="editorial-lines">{#each verse as line, lineIndex}<LyricLine {line} hang={!centered} chords={shownChords?.verses[index]?.[lineIndex]} last={lineIndex === verse.length - 1} />{/each}</div>
          </div>
        {:else if badged}
          <div class="badge-line"><span class="reader-badge" aria-hidden="true"><span>{index + 1}</span></span></div>
          {#each verse as line, lineIndex}<LyricLine {line} hang={!centered} chords={shownChords?.verses[index]?.[lineIndex]} last={lineIndex === verse.length - 1} />{/each}
        {:else}
          {#if minimal}<span aria-hidden="true" class="minimal-number">{index + 1}.</span>{/if}
          {#each verse as line, lineIndex}
            {#if !minimal && lineIndex === 0}<div class="first"><span aria-hidden="true" class={['verse-number', { 'over-chords': shownChords?.verses[index]?.[0]?.marks.length }]}>{index + 1}.</span><LyricLine {line} hang={false} chords={shownChords?.verses[index]?.[0]} last={verse.length === 1} /></div>
            {:else}<LyricLine {line} hang={!centered} chords={shownChords?.verses[index]?.[lineIndex]} last={lineIndex === verse.length - 1} />{/if}
          {/each}
        {/if}
        {#if manuscript}<div class="manuscript-divider" aria-hidden="true"></div>{/if}
      </section>
      {#if view.chorus && (index === 0 || entry.text.chorusAfterEachVerse)}
        <section class={['chorus', { folded: layout !== 'CARDED' && index > 0 && !fullChorus && !expanded.includes(index) }]} aria-label={strings.reader_chorus}>
          {#if index > 0 && !fullChorus && !expanded.includes(index)}
            {#if layout !== 'CARDED'}
              <button type="button" class="folded-preview" aria-label={strings.reader_chorus_show} onclick={() => (expanded = [...expanded, index])}>
                <span class="chorus-mark"><Icon name="repeat" /></span>
                <span class="preview-text" aria-hidden="true"><b>{strings.reader_chorus}</b>{foldedChorusPreview(view.chorus[0]?.source ?? '')}</span>
                <span class="preview-arrow"><Icon name="arrowDown" /></span>
              </button>
            {:else}
              <button type="button" aria-label={strings.reader_chorus_show} onclick={() => (expanded = [...expanded, index])}>{strings.reader_chorus_folded}</button>
            {/if}
          {:else if layout !== 'CARDED'}
            <div class="chorus-card">
              <span class="chorus-mark"><Icon name="repeat" /></span>
              <div class="chorus-content">
                <div class={['chorus-header', { foldable: index > 0 && !fullChorus }]}>
                  <span class="chorus-label">{strings.reader_chorus}</span>
                  {#if index > 0 && !fullChorus}<button type="button" aria-label={strings.reader_chorus_fold} onclick={() => (expanded = expanded.filter((item) => item !== index))}><span class="fold-icon"><Icon name="arrowUp" /></span></button>{/if}
                </div>
                {#each view.chorus as line, lineIndex}<LyricLine {line} hang={!centered} chords={shownChords?.chorus?.[lineIndex]} last={lineIndex === view.chorus.length - 1} />{/each}
              </div>
            </div>
          {:else}
            <div class="chorus-label">{strings.reader_chorus}</div>
            {#each view.chorus as line, lineIndex}<LyricLine {line} hang={!centered} chords={shownChords?.chorus?.[lineIndex]} last={lineIndex === view.chorus.length - 1} />{/each}
            {#if index > 0 && !fullChorus}<button type="button" aria-label={strings.reader_chorus_fold} onclick={() => (expanded = expanded.filter((item) => item !== index))}>{strings.reader_chorus_fold}</button>{/if}
          {/if}
        </section>
      {/if}
    {/each}
    {#if previewEntry && preview}
      <div class={['swipe-preview', { previous: swipeOffset > 0 }]} aria-hidden="true">
        <div class="meta">{previewEntry.number}<span>{corpus.books.find((item) => item.id === previewEntry?.bookId)?.title}</span></div>
        <h1>{preview.title}</h1>
        {#each preview.verses as verse, index}
          <section class="verse">{#each verse as line, lineIndex}<LyricLine {line} hang={!centered} chords={previewChords?.verses[index]?.[lineIndex]} last={lineIndex === verse.length - 1} />{/each}</section>
          {#if preview.chorus && (index === 0 || previewEntry.text.chorusAfterEachVerse)}
            <section class="chorus"><div class="chorus-label">{strings.reader_chorus}</div>{#each preview.chorus as line, lineIndex}<LyricLine {line} hang={!centered} chords={previewChords?.chorus?.[lineIndex]} last={lineIndex === preview.chorus.length - 1} />{/each}</section>
          {/if}
        {/each}
      </div>
    {/if}
  </article>
  {#if readerScroll}
    {#key songKey(bookId, number)}
      <AutoScroll autoStart={autoContinue} onadvance={list && run.next ? () => go(1, true) : null} scroll={readerScroll} key={songKey(bookId, number)} hidden={focus} lineHeight={typography.size * typography.lineHeight} load={adapter.loadAutoScroll} save={adapter.saveAutoDuration} previous={adjacent[0]} next={adjacent[1]} previousLabel={prevLabel()} nextLabel={nextLabel()} onprevious={() => go(-1)} onnext={() => go(1)} onenterfocus={() => { focus = true; }} favourite={saved.contains({ bookId, number })} favouriteBusy={!saved.ready || saved.busy} favouriteFailed={saved.failed} onfavourite={() => saved.toggle({ bookId, number })} canUndo={saved.undoValue?.kind === 'favourite'} onundo={() => saved.undo()} />
    {/key}
  {/if}
  {#if focus}<button type="button" class={['focus-exit', { dim: focusDim }]} aria-label={strings.reader_focus_exit} onclick={() => { focus = false; }}>✕</button>{/if}
  {#if more}
    <Sheet title={strings.reader_more_options} closeLabel={strings.jump_close} onclose={() => (more = false)}>
      <div class="ask">
        <button type="button" onclick={() => { more = false; card = true; }}>{strings.reader_lyric_card}</button>
        {#if chords}<button type="button" onclick={shareChords}>{strings.reader_share_chords}</button>{/if}
        <!-- Any file, as on Android: a .cho picker filter greys files out on iOS. -->
        <label class="pick-file">{strings.reader_import_chords}<input type="file" onchange={(event) => void importChords(event.currentTarget)} /></label>
      </div>
    </Sheet>
  {/if}
  {#if card}
    <LyricCardSheet number={entry.number} title={view.title} bookTitle={book?.title ?? null} solfa={view.solfa}
      sections={shareSections(entry)} {adapter} onclose={() => (card = false)} />
  {/if}
  {#if askReplace}
    <Sheet title={strings.chords_out_of_date_title} closeLabel={strings.jump_cancel} onclose={() => (askReplace = false)}>
      <p>{strings.chords_out_of_date_body}</p>
      <div class="ask">
        <button type="button" onclick={shareOld}>{strings.chords_out_of_date_share}</button>
        <button type="button" class="danger" onclick={() => editChords(true)}>{strings.chords_out_of_date_replace}</button>
        <button type="button" onclick={() => (askReplace = false)}>{strings.jump_cancel}</button>
      </div>
    </Sheet>
  {/if}
  {#if editing}
    <ChordEditor start={editing} canDelete={chordSource.sheet !== null} {bookChords} onchange={chordsChanged} ondelete={deleteChords} ondone={chordsDone} />
  {/if}
  {#if pad}
    <Sheet title={strings.jump_number_title} closeLabel={strings.jump_close} onclose={() => (pad = false)}>
      <NumberPad initialBook={bookId} onopen={open} />
    </Sheet>
  {/if}
{/if}

<style>
  .page { color: var(--kl-on-surface); position: relative; touch-action: pan-y; padding: 12px calc(env(safe-area-inset-right) + 20px) calc(env(safe-area-inset-bottom) + var(--reader-bottom)) calc(env(safe-area-inset-left) + 20px); }
  .centered .heading, .centered .verse, .centered .chorus { text-align: center; }
  .centered .meta { justify-content: center; flex-wrap: wrap; }
  .centered .first { justify-content: center; }
  .emphasis .verse, .emphasis .chorus { font-weight: 700; }
  .split { --reader-verse-fill: var(--reader-split-badge-fill); --reader-verse-ink: var(--reader-split-badge-ink); }
  .split .verse { margin-left: 0; margin-right: 0; padding: 11px 14px; border: var(--kl-card-border-width) solid var(--kl-card-border); border-radius: var(--kl-radius-card); background: var(--reader-split-fill, var(--kl-card-bg)); }
  .badge-line { margin-bottom: 4px; line-height: 0; }
  .reader-badge { position: relative; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 24px; min-height: 24px; padding: 0 4px; border-radius: var(--reader-verse-radius); clip-path: var(--reader-verse-clip); background: linear-gradient(var(--reader-verse-frame), var(--reader-verse-frame)), var(--reader-verse-fill); color: var(--reader-verse-ink); font-size: 12px; line-height: 16px; font-weight: 500; font-family: var(--reader-verse-font); font-variant-numeric: tabular-nums; }
  .reader-badge::before { content: ''; position: absolute; z-index: -1; inset: var(--reader-verse-frame-width); border-radius: calc(var(--reader-verse-radius) - var(--reader-verse-frame-width)); background: var(--reader-verse-fill); }
  :global(:root[data-style="AMOLED_MINT"]) .reader-badge::before, :global(:root[data-style="CYBERPUNK_SYNTH"]) .reader-badge::before { clip-path: polygon(var(--reader-verse-inner-cut) 0, calc(100% - var(--reader-verse-inner-cut)) 0, 100% var(--reader-verse-inner-cut), 100% calc(100% - var(--reader-verse-inner-cut)), calc(100% - var(--reader-verse-inner-cut)) 100%, var(--reader-verse-inner-cut) 100%, 0 calc(100% - var(--reader-verse-inner-cut)), 0 var(--reader-verse-inner-cut)); }
  .manuscript-divider { height: .6px; margin-top: 8px; background: var(--kl-accent); opacity: .22; }
  .editorial-verse { display: flex; align-items: flex-start; }
  .editorial-number { flex: 0 0 34px; font-size: 30px; line-height: 32px; font-weight: 900; color: var(--kl-accent); }
  .editorial-lines { min-width: 0; flex: 1; }
  .minimal-number { display: block; margin-bottom: 2px; color: var(--kl-on-surface-variant); font-size: 12px; font-weight: 600; line-height: normal; }
  .heading { margin-bottom: 28px; }
  .meta { display: flex; align-items: center; gap: 8px; color: var(--kl-on-surface-variant); }
  .number { min-width: 44px; min-height: 44px; padding: 2px 9px; border: 1px solid var(--kl-badge-border); border-radius: var(--kl-radius-badge); background: var(--kl-badge-bg); color: var(--kl-badge-text); }
  .solfa { color: var(--kl-accent); }
  .details { color: var(--kl-on-surface-variant); font-size: 14px; margin: 4px 0 0; }
  h1 { margin: 10px 0 0; font-size: min(42px, calc(var(--reader-size) * 1.15)); line-height: 1.2; overflow-wrap: anywhere; }
  .verse, .chorus { margin: 0 4px calc(var(--reader-size) * 1.15); font-size: var(--reader-size); line-height: var(--reader-line); overflow-wrap: anywhere; }
  .first { display: flex; gap: .5em; }
  .verse-number { color: var(--kl-accent); font-weight: bold; }
  .verse-number.over-chords { padding-top: .708em; line-height: 1.25; }
  .first :global(.chorded) { flex: 1; min-width: 0; }
  .chord-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
  .centered .chord-actions { justify-content: center; }
  .ask { display: flex; flex-direction: column; gap: 8px; }
  .more { min-width: 44px; font-size: 22px; }
  .pick-file { position: relative; display: flex; align-items: center; justify-content: center; min-height: 44px; color: var(--kl-accent); cursor: pointer; }
  .pick-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .pick-file:focus-within { outline: 2px solid var(--kl-accent); border-radius: 8px; }
  .ask .danger { color: var(--kl-error); }
  .chord-chip { min-width: 44px; padding: 0 14px; border: 1px solid var(--kl-badge-border); border-radius: 999px; font-size: 14px; font-weight: 600; }
  .chord-chip[aria-pressed="true"] { background: var(--kl-badge-bg); color: var(--kl-badge-text); }
  .chorus { padding: 12px; border-left: 3px solid var(--kl-chorus-bar-start); background: var(--reader-chorus, var(--kl-chorus-bg)); }
  .variant .chorus { margin-left: -6px; margin-right: -6px; padding: 10px 12px 14px 0; border: var(--reader-chorus-frame-width, var(--kl-card-border-width)) solid var(--reader-chorus-frame, var(--kl-chorus-border)); border-radius: var(--kl-radius-card); }
  .chorus-card { display: flex; }
  .chorus-mark { flex: 0 0 42px; box-sizing: border-box; display: flex; align-items: center; height: 28px; padding-left: 16px; color: var(--kl-accent); }
  .chorus-mark :global(svg) { width: 20px; height: 20px; }
  .chorus-content { flex: 1; min-width: 0; }
  .chorus-header { display: flex; align-items: center; min-height: 28px; margin-bottom: 2px; }
  .centered .chorus-header:not(.foldable) { justify-content: center; }
  .chorus-header button { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin-left: auto; }
  .fold-icon { position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; color: var(--kl-on-surface); }
  .fold-icon::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: var(--kl-accent); opacity: .1; }
  .fold-icon :global(svg) { position: relative; width: 22px; height: 22px; opacity: .75; }
  .variant .chorus.folded { box-sizing: border-box; min-height: 48px; padding: 6px 0; }
  .folded-preview { display: flex; align-items: center; width: 100%; min-height: 44px; padding: 0; text-align: start; }
  .preview-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--kl-on-surface-variant); font-size: 15.5px; }
  .preview-text b { color: var(--kl-accent); }
  .preview-arrow { flex: 0 0 auto; display: flex; padding: 0 14px; color: var(--kl-on-surface-variant); }
  .preview-arrow :global(svg) { width: 22px; height: 22px; }
  .variant .chorus-label { font-size: 12px; line-height: 14px; letter-spacing: 1.2px; text-transform: uppercase; }
  .chorus-label { color: var(--kl-accent); font-size: .675em; font-weight: bold; }
  .swipe-preview { position: absolute; top: 0; left: calc(100% + 16px); box-sizing: border-box; width: 100%; min-height: 100%; padding: 12px 20px; background: var(--kl-bg); }
  .swipe-preview.previous { left: auto; right: calc(100% + 16px); }
  .swipe-preview h1 { margin-bottom: 28px; }
  button { min-height: 44px; border: 0; background: transparent; color: var(--kl-accent); font: inherit; }
  .run-exit { min-width: 44px; touch-action: manipulation; }
  .focus-exit { position: fixed; right: calc(env(safe-area-inset-right) + 16px); bottom: calc(env(safe-area-inset-bottom) + 16px); width: 44px; border-radius: 50%; background: var(--kl-icon-button-bg); color: var(--kl-icon-button-tint); opacity: .8; transition: opacity 300ms; }
  .focus-exit.dim { opacity: .4; }
  @media (prefers-reduced-motion: reduce) { .focus-exit { transition: none; } }
  .notice { margin: 20px; color: var(--kl-on-surface-variant); }
</style>
