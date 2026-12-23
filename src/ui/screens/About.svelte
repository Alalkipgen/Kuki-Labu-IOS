<script lang="ts">
  import { androidVersion, licenceTexts, type Licence } from '../../models/about.ts';
  import { app } from '../../state/app.svelte.ts';
  import type { BookInfo } from '../../models/hymn.ts';
  import { corpus } from '../../state/corpus.svelte.ts';
  import { formatPlural, formatString, strings } from '../../strings.gen.ts';
  import Sheet from '../components/Sheet.svelte';
  let { onclose }: { onclose: () => void } = $props();
  let view = $state<'about' | 'licences' | Licence>('about');
  const rights = (status: string) => status === 'public-domain' ? strings.rights_public_domain : status === 'permission' ? strings.rights_permission : status === 'owner-decision' ? strings.rights_owner_decision : strings.rights_unsettled;
  const versionLabel = () => formatString('web_about_android_version', androidVersion);
  const dataLabel = (version: number) => formatString('about_data_version', version);
  const hymnCount = (book: BookInfo) => formatPlural('setlist_hymn_count', book.hymnCount, book.hymnCount);
  const bookDescription = (book: BookInfo) => book.edition?.trim() || formatString('credits_rights', rights(book.rightsStatus));
  const bookLabel = (book: BookInfo) => formatString('about_see_book_named', book.title);
  const titles: Record<Licence, string> = { apache: strings.licence_apache, ofl: strings.licence_ofl, svelte: strings.web_licence_svelte, fflate: strings.web_licence_fflate };
</script>

{#if view === 'about'}
  <Sheet title={strings.settings_about} closeLabel={strings.settings_close} {onclose}>
    <h3>{strings.app_name}</h3>
    <p>{versionLabel()}</p>
    {#if corpus.dataVersion !== null}<p>{dataLabel(corpus.dataVersion)}</p>{/if}
    <p>{strings.about_free} · {strings.about_offline}</p>
    {#if corpus.books.length}
      <h3>{strings.settings_credits}</h3>
      <p>{strings.about_credits_intro}</p>
      {#each corpus.books as book (book.id)}
        <div class="book"><div><strong>{book.title}</strong><p>{hymnCount(book)}</p><p>{bookDescription(book)}</p></div>
          <button type="button" aria-label={bookLabel(book)} onclick={() => { onclose(); app.openBook(book.id); }}>{strings.about_see_book}</button></div>
      {/each}
    {/if}
    <nav class="links">
      <a href="https://github.com/Alalkipgen/Kuki-Labu" target="_blank" rel="noopener noreferrer">{strings.about_source_code}</a>
      <a href="https://alalkipgen.github.io/Kuki-Labu/privacy.html" target="_blank" rel="noopener noreferrer">{strings.about_privacy_policy}</a>
      <button type="button" onclick={() => { view = 'licences'; }}>{strings.licences_title}</button>
    </nav>
    <p>{strings.about_footnote}</p>
  </Sheet>
{:else if view === 'licences'}
  <Sheet title={strings.licences_sheet_title} closeLabel={strings.settings_close} {onclose}>
    <button type="button" onclick={() => { view = 'about'; }}>{strings.licences_back_to_about}</button>
    <p>{strings.licences_intro}</p>
    <h3>{strings.licences_app}</h3><button type="button" onclick={() => { view = 'apache'; }}>{strings.licences_app_name} · {strings.licence_apache}</button>
    <h3>{strings.licences_fonts}</h3><button type="button" onclick={() => { view = 'ofl'; }}>{strings.licence_ofl}</button>
    <h3>{strings.licences_libraries}</h3>
    <button type="button" onclick={() => { view = 'svelte'; }}>{strings.web_licence_svelte} · {strings.licence_mit}</button>
    <button type="button" onclick={() => { view = 'fflate'; }}>{strings.web_licence_fflate} · {strings.licence_mit}</button>
  </Sheet>
{:else}
  <Sheet title={titles[view]} closeLabel={strings.settings_close} {onclose}>
    <button type="button" onclick={() => { view = 'licences'; }}>{strings.licences_back_to_list}</button>
    <pre>{licenceTexts[view]}</pre>
  </Sheet>
{/if}

<style>
  .book { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--kl-card-border); }
  .links { display: grid; }
  button, a { display: flex; align-items: center; min-height: 44px; padding: 0 8px; border: 0; border-radius: var(--kl-radius-badge); background: transparent; color: var(--kl-accent); font: inherit; text-align: left; touch-action: manipulation; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
</style>
