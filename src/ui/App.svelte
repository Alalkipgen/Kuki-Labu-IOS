<script lang="ts">
  // The app frame: the four tabs stay mounted, so each keeps its place; the reader opens over them.
  // A browser tab shows the install guide and an in-app browser the "Open in Safari" screen
  // (docs/DESIGN.md §8). Screens arrive item by item (docs/PLAN.md Phase 3).
  import type { HymnUpdateAdapter } from '../models/hymnUpdateAdapter.ts';
  import type { AutoScrollSettings } from '../models/autoScroll.ts';
  import type { ReaderBackground, ReaderCanvas } from '../models/readerBackground.ts';
  import type { ReaderTypography } from '../models/readingTypography.ts';
  import type { ReaderAdapter } from '../models/readerAdapter.ts';
  import type { ReaderLocalSettings, ReaderLocalKey } from '../models/readerLocalSettings.ts';
  import type { ReaderVisibility, ReaderVisibilityKey } from '../models/readerVisibility.ts';
  import type { EntryKey, HymnEntry } from '../models/hymn.ts';
  import { app } from '../state/app.svelte.ts';
  import { router } from '../state/router.svelte.ts';
  import { corpus } from '../state/corpus.svelte.ts';
  import { look } from '../state/look.svelte.ts';
  import { TABS } from '../state/routes.ts';
  import PushedScreen from './components/PushedScreen.svelte';
  import TabBar from './components/TabBar.svelte';
  import UpdatePrompt from './components/UpdatePrompt.svelte';
  import InAppBrowserGate from './screens/InAppBrowserGate.svelte';
  import InstallGuide from './screens/InstallGuide.svelte';
  import Library from './screens/Library.svelte';
  import Search from './screens/Search.svelte';
  import Reader from './screens/Reader.svelte';
  import type { ReadingSaves } from './components/ReadingSheet.svelte';
  import Settings from './screens/Settings.svelte';
  import Studio from './screens/Studio.svelte';
  import Customizer from './screens/Customizer.svelte';
  import type { UiVariantOverrides } from '../domain/uiVariants.ts';
  import type { PickUndo, StyleName } from '../models/uiStyles.ts';
  import type { Decoded } from '../domain/backup.ts';
  import type { BackupContents, RestoreCounts } from '../models/backup.ts';
  import Saved from './screens/Saved.svelte';

  let { pickLook, undoLook, saveCustom, patchLook, saveAppTextScale, hymnUpdates, storageEstimate, prepareBackup, saveBackup, inspectBackup, applyBackup, readLocalSettings, saveLocalSetting, readEntry, readFullChorus, readSolfaSetting, readChords, saveChords, shareChords, readChordFile, readCardChoice, saveCardChoice, canShareImage, shareImage, readTypography, readBackground, readLayout, startKeepAwake, saveTextSize, saveLineSpacing, readVisibility, saveVisibility, canKeepScreenOn, loadAutoScroll, saveAutoDuration, shareText, copyText }: { pickLook: (style: StyleName) => Promise<PickUndo | null>; undoLook: (undo: PickUndo) => Promise<void>; saveCustom: (overrides: UiVariantOverrides) => Promise<void>; patchLook: (patch: UiVariantOverrides) => Promise<void>; saveAppTextScale: (percent: number) => Promise<void>; hymnUpdates: HymnUpdateAdapter; storageEstimate: () => Promise<number | null>; prepareBackup: () => Promise<string>; saveBackup: (text: string) => Promise<boolean>; inspectBackup: (file: File) => Promise<Decoded | { kind: 'unreadable' }>; applyBackup: (contents: BackupContents) => Promise<RestoreCounts>; readLocalSettings: () => Promise<ReaderLocalSettings>; saveLocalSetting: (key: ReaderLocalKey, value: number | string) => Promise<void>; loadAutoScroll: (key: string) => Promise<AutoScrollSettings>; saveAutoDuration: (key: string, value: number | null) => Promise<void>; readEntry: (key: EntryKey) => Promise<HymnEntry | null>;
    readFullChorus: () => Promise<boolean>; readSolfaSetting: () => Promise<boolean>; readChords: ReaderAdapter['readChords']; saveChords: ReaderAdapter['saveChords']; shareChords: ReaderAdapter['shareChords']; readChordFile: ReaderAdapter['readChordFile']; readCardChoice: ReaderAdapter['readCardChoice']; saveCardChoice: ReaderAdapter['saveCardChoice']; canShareImage: ReaderAdapter['canShareImage']; shareImage: ReaderAdapter['shareImage']; readTypography: () => Promise<ReaderTypography>;
    readBackground: () => Promise<ReaderBackground | null>; readLayout: () => Promise<string>; startKeepAwake: () => () => void; saveTextSize: (value: number) => Promise<void>; saveLineSpacing: (value: number) => Promise<void>; readVisibility: () => Promise<ReaderVisibility>;
    saveVisibility: (key: ReaderVisibilityKey, value: boolean) => Promise<void>; canKeepScreenOn: boolean; shareText: ReaderAdapter['shareText']; copyText: ReaderAdapter['copyText'] } = $props();

  // Tabs whose screens are not built yet show their title.

  let readerCanvas = $state<ReaderCanvas | null>(null);
  let readerFocus = $state(false);
  let readerScroll = $state<HTMLElement>();
  const readerAdapter: ReaderAdapter = $derived({ readEntry, readFullChorus, readSolfaSetting, readChords, saveChords, shareChords, readChordFile, readCardChoice, saveCardChoice, canShareImage, shareImage, readTypography,
    saveShowChords: (value) => saveVisibility('show_chords', value),
    readBackground, readLayout, startKeepAwake, loadAutoScroll, saveAutoDuration, shareText, copyText,
    onBackground: (value) => { readerCanvas = value; } });
  const saves: ReadingSaves = $derived({ saveTextSize, saveLineSpacing, saveVisibility, saveLocalSetting, pickLook, undoLook, patchLook });
  const covered = $derived(['reader', 'studio', 'customizer'].includes(router.route.screen));
</script>

{#if app.mode === 'browser'}
  <InstallGuide />
{:else if app.mode === 'inApp'}
  <InAppBrowserGate />
{:else}
  <div class="frame">
    <div class={['home', { covered }]}>
      <div class="tabs">
        {#each TABS as tab (tab)}
          <main class={['tab', { active: router.tab === tab }]}>
            {#if tab === 'library'}
              <Library {hymnUpdates} showHymnOfDay={look.ready && look.overrides.showHymnOfDay === true} showContinueCard={look.ready && look.overrides.showContinueCard !== false} />
            {:else if tab === 'search'}
              <Search />
            {:else if tab === 'settings'}
              <Settings {patchLook} {saveAppTextScale} {hymnUpdates} {storageEstimate} {prepareBackup} {saveBackup} {inspectBackup} {applyBackup} {readLocalSettings} {saveLocalSetting} {readTypography} {saveTextSize} {saveLineSpacing} {readVisibility} {saveVisibility} {canKeepScreenOn} />
            {:else}
              <Saved />
            {/if}
          </main>
        {/each}
      </div>
      <TabBar />
    </div>
    {#if router.route.screen === 'reader'}
      <PushedScreen onback={() => router.back()} background={readerCanvas} focus={readerFocus} bar={false} bind:scroll={readerScroll}><Reader bind:focus={readerFocus} {readerScroll} adapter={readerAdapter} {saves} bookId={router.route.bookId} number={router.route.number} setlistId={router.route.setlist} /></PushedScreen>
    {:else if router.route.screen === 'studio'}
      <PushedScreen onback={() => router.back()}><Studio pick={pickLook} undo={undoLook} /></PushedScreen>
    {:else if router.route.screen === 'customizer'}
      <PushedScreen onback={() => router.back()} bar={false}><Customizer save={saveCustom} /></PushedScreen>
    {/if}
  </div>
{/if}

{#if app.updateReady && router.route.screen !== 'reader'}
  <UpdatePrompt lifted={router.route.screen === 'library' && corpus.books.length > 0} onreload={() => app.applyUpdate()} />
{/if}

<style>
  .frame {
    position: fixed;
    inset: 0;
    overflow: hidden;
  }
  /* The tab screens run under the floating dock and end with --kl-dock-room of space. */
  .home {
    --kl-dock-room: calc(env(safe-area-inset-bottom) + 72px);
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
  }
  /* Hidden while the reader covers it, and only after the slide has finished. */
  .covered {
    visibility: hidden;
    transition: visibility 0s 300ms;
  }
  .tabs {
    position: relative;
    flex: 1;
  }
  .tab {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    visibility: hidden;
    opacity: 0;
  }
  .tab.active {
    visibility: visible;
    opacity: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    .tab {
      transition: opacity 150ms, visibility 0s 150ms;
    }
    .tab.active {
      transition: opacity 150ms;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .covered {
      transition: none;
    }
  }
</style>
