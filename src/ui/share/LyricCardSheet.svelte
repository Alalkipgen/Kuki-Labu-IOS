<script lang="ts">
  // Lyric card sheet: the picture is drawn before the tap, so Share keeps iOS's user activation (W-121).
  import { untrack } from 'svelte';
  import type { ReaderAdapter } from '../../models/readerAdapter.ts';
  import { formatString, strings } from '../../strings.gen.ts';
  import Sheet from '../components/Sheet.svelte';
  import { ASPECTS, STYLES, storedAspect, storedStyle, subtitle, type Aspect, type CardStyle } from './cardLayout.ts';
  import { drawCard, rgba } from './cardRender.ts';

  let { number, title, bookTitle, solfa, sections, adapter, onclose }: {
    number: number; title: string; bookTitle: string | null; solfa: string | null;
    sections: { verse: number | null; lines: string[] }[]; adapter: ReaderAdapter; onclose: () => void;
  } = $props();
  const styleKeys = Object.keys(STYLES) as CardStyle[], aspectKeys = Object.keys(ASPECTS) as Aspect[];
  let chosen = $state(0);
  let style = $state<CardStyle>('SPOTIFY_OCEAN');
  let aspect = $state<Aspect>('PORTRAIT');
  let ready = $state(false);
  let image = $state.raw<{ url: string; file: File } | null>(null);
  let failed = $state(false);

  $effect(() => {
    let live = true;
    void untrack(() => adapter.readCardChoice()).then((value) => {
      if (live) { style = storedStyle(value.style); aspect = storedAspect(value.aspect); ready = true; }
    });
    return () => { live = false; };
  });

  const label = (index: number) => sections[index]?.verse === null ? strings.reader_chorus : formatString('reader_verse', sections[index]?.verse ?? 1);
  const chip = (index: number) => index === chosen || sections[index]?.verse === null ? label(index) : String(sections[index]?.verse);
  const styleName = (key: CardStyle) => strings[STYLES[key].name as keyof typeof strings] as string;
  const aspectName = (key: Aspect) => strings[ASPECTS[key].name as keyof typeof strings] as string;
  const aspectLabel = (key: Aspect) => formatString('lyric_card_size_option', ASPECTS[key].short, aspectName(key));
  const preview = () => formatString('lyric_card_preview', label(chosen), styleName(style), ASPECTS[aspect].short);
  const sheetTitle = () => strings.reader_lyric_card;

  $effect(() => {
    if (!ready || !sections[chosen]) return;
    const input = { number, title, subtitle: subtitle(bookTitle, label(chosen)), solfa, lines: sections[chosen]!.lines, style, aspect,
      badge: (times: number) => formatString('reader_repeat_badge', times), wordmark: strings.app_name };
    const size = ASPECTS[aspect];
    let live = true, url = '';
    image = null; failed = false;
    const draw = (): void => {
      if (!live) return;
      const canvas = document.createElement('canvas');
      canvas.width = size.width; canvas.height = size.height;
      try {
        drawCard(canvas.getContext('2d')!, input, () => document.createElement('canvas'));
        canvas.toBlob((blob) => {
          // Free the large backing store at once; iOS keeps canvas memory until it is shrunk.
          canvas.width = 0; canvas.height = 0;
          if (!live) return;
          if (!blob) { failed = true; return; }
          const file = new File([blob], `kuki_labu_card.png`, { type: 'image/png' });
          url = URL.createObjectURL(file);
          image = { url, file };
        }, 'image/png');
      } catch { canvas.width = 0; canvas.height = 0; failed = true; }
    };
    // Canvas text takes only fonts that are already loaded: wait for Inter's bold.
    void document.fonts.load('bold 16px Inter').then(draw, draw);
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  });

  function choose(nextStyle: CardStyle, nextAspect: Aspect): void {
    style = nextStyle; aspect = nextAspect;
    void adapter.saveCardChoice(nextStyle, nextAspect).catch(() => {});
  }
  function share(): void {
    if (image) void adapter.shareImage(image.file).catch(() => { failed = true; });
  }
</script>

<Sheet title={sheetTitle()} closeLabel={strings.jump_close} {onclose}>
  <div class="preview">
    {#if image}<img src={image.url} alt={preview()} />{/if}
  </div>
  {#if failed}<p role="alert">{strings.web_card_failed}</p>{/if}
  <div class="row colours">
    {#each styleKeys as value}
      <button type="button" class="dot" aria-label={styleName(value)} aria-pressed={style === value} onclick={() => choose(value, aspect)}>
        <span style:background={`linear-gradient(160deg, ${STYLES[value].start}, ${STYLES[value].end})`} style:border-color={rgba(STYLES[value].accent, 0.8)}></span>
      </button>
    {/each}
  </div>
  <p class="name" aria-hidden="true">{styleName(style)}</p>
  <h3>{strings.lyric_card_section}</h3>
  <div class="row">
    {#each sections as _section, index}
      <button type="button" class="chip" aria-label={label(index)} aria-pressed={chosen === index} onclick={() => (chosen = index)}>{chip(index)}</button>
    {/each}
  </div>
  <h3>{strings.lyric_card_size}</h3>
  <div class="row">
    {#each aspectKeys as value}
      <button type="button" class="chip wide" aria-pressed={aspect === value} onclick={() => choose(style, value)}>{aspectLabel(value)}</button>
    {/each}
  </div>
  <button type="button" class="share" disabled={!image} onclick={share}>{strings.reader_share_image}</button>
  {#if image && !adapter.canShareImage(image.file)}<p class="name">{strings.web_card_hold_to_save}</p>{/if}
</Sheet>

<style>
  .preview { display: flex; align-items: center; justify-content: center; height: 298px; margin: 8px 0; }
  img { max-width: 100%; max-height: 100%; border-radius: 14px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .colours { display: grid; grid-template-columns: repeat(4, 44px); justify-content: center; column-gap: 16px; }
  h3 { margin: 14px 0 8px; color: var(--kl-on-surface-variant); font-size: 0.8125rem; }
  .name { margin: 4px 0 0; text-align: center; color: var(--kl-on-surface-variant); font-size: 0.8125rem; }
  button { min-width: 44px; min-height: 44px; font: inherit; touch-action: manipulation; }
  .dot { display: flex; align-items: center; justify-content: center; width: 44px; padding: 0; border: 2px solid transparent; border-radius: 50%; background: transparent; }
  .dot[aria-pressed="true"] { border-color: var(--kl-accent); }
  .dot span { width: 28px; height: 28px; border: 1px solid; border-radius: 50%; }
  .chip { padding: 0 14px; border: 1px solid var(--kl-card-border); border-radius: 999px; background: var(--kl-card-bg); color: var(--kl-on-surface); }
  .wide { flex: 1; }
  .chip[aria-pressed="true"] { background: var(--kl-accent); border-color: var(--kl-accent); color: var(--kl-bg); }
  .share { width: 100%; margin-top: 18px; border: 0; border-radius: 999px; background: var(--kl-accent); color: var(--kl-bg); font-weight: 700; }
  .share:disabled { opacity: .38; }
</style>
