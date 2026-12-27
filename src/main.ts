// Composition root (docs/ARCHITECTURE.md §5): the one module that joins data/ and platform/ to
// the screens. The boot outcome is also reported as data attributes on <html> (no UI text).
import 'virtual:kl-themes.css';
import 'virtual:kl-fonts.css';
import './theme/base.css';
import { mount } from 'svelte';
import { connectWhenOpen, hymnsSchema, sharedDatabase, userSchema } from './data/db.ts';
import { exportBackup, restoreBackup } from './data/backupIO.ts';
import { markBackupSaved, observeBackup, setReminderEnabled } from './data/backupReminder.ts';
import { backupReminder } from './state/backupReminder.svelte.ts';
import { MAX_TEXT_CHARS, parse as parseBackup } from './domain/backup.ts';
import type { BackupContents } from './models/backup.ts';
import { readSetlists, createSetlist, renameSetlist, deleteSetlist, addSetlistEntry, removeSetlistEntry, moveSetlistEntry, importSetlist } from './data/setlists.ts';
import { readHistory, recordHistory, clearHistory, restoreHistory, removeHistory } from './data/history.ts';
import { addFavourite, addToCollection, createCollection, deleteCollection, readSaved, removeFavourite, removeFromCollection, renameCollection, undoSaved } from './data/favourites.ts';
import { readRecentSearches, writeRecentSearches } from './data/recentSearches.ts';
import { readAutoScroll, writeSongDuration, readLocalReaderSettings, writeLocalReaderSetting, readKeepScreenOn, readReaderBackground, readReaderLayout, readReaderTypography, readReaderVisibility, readRepeatChorusFull, readCardChoice, writeCardChoice, readAppTextScale, writeAppTextScale, readFontPreset, writeFontPreset, readShowChords, readShowSolfa, writeReaderLineSpacing, writeReaderTextSize, writeReaderVisibility } from './data/readingSettings.ts';
import { DEFAULT_SETTINGS } from './models/settings.ts';
import { loadCorpus, loadEntry } from './data/importer.ts';
import { patchOverrides, pickStyle, readLook, saveOverrides, undoPick } from './data/lookSettings.ts';
import type { PickUndo, StyleName } from './models/uiStyles.ts';
import { look } from './state/look.svelte.ts';
import { applyCustomLook, applyLook, applyTextScale, mirroredIconPack, mirroredTextScale } from './platform/look.ts';
import { customAttrs, customCss } from './theme/customLook.ts';
import type { UiVariantOverrides } from './domain/uiVariants.ts';
import { readFontFile } from './data/fontFiles.ts';
import { createFontLoader, useFont } from './platform/fonts.ts';
import { fonts } from './state/font.svelte.ts';
import { createHymnUpdateFlow } from './data/hymnUpdateFlow.ts';
import { storageEstimate } from './platform/storageEstimate.ts';
import type { EntryKey } from './models/hymn.ts';
import type { ReaderLocalKey } from './models/readerLocalSettings.ts';
import type { ReaderVisibilityKey } from './models/readerVisibility.ts';
import { readUserChords, saveUserChords } from './data/userChords.ts';
import { readFileText, shareFile, shareSetlist, canShareFile, shareOrDownload } from './platform/files.ts';
import { copyText } from './platform/clipboard.ts';
import { shareText } from './platform/shareText.ts';
import { detectBrowser, detectDisplayMode, supportsHomeScreenWakeLock } from './platform/env.ts';
import { keepScreenAwake } from './platform/wakeLock.ts';
import { requestPersistence } from './platform/persist.ts';
import { registerServiceWorker } from './platform/swRegister.ts';
import { app } from './state/app.svelte.ts';
import { corpus } from './state/corpus.svelte.ts';
import { router } from './state/router.svelte.ts';
import { saved } from './state/saved.svelte.ts';
import { setlists } from './state/setlists.svelte.ts';
import { historyState } from './state/history.svelte.ts';
import { recentSearches } from './state/recentSearches.svelte.ts';
import { readerTypography } from './models/readingTypography.ts';
import App from './ui/App.svelte';

const mode = detectDisplayMode();
// Stores ask for the connection on every use, so a reopened one reaches them too.
const hymnsDb = sharedDatabase(hymnsSchema);
const userDb = sharedDatabase(userSchema);
const readFullChorus = async () => {
  try { return await readRepeatChorusFull(await userDb()); }
  catch { return DEFAULT_SETTINGS.repeat_chorus_full; }
};
const readSolfaSetting = async () => {
  try { return await readShowSolfa(await userDb()); }
  catch { return DEFAULT_SETTINGS.show_solfa; }
};
const readChords = async (key: EntryKey) => {
  try {
    const db = await userDb();
    const [show, sheet] = await Promise.all([readShowChords(db), readUserChords(db, key)]);
    return { show, sheet };
  } catch { return { show: DEFAULT_SETTINGS.show_chords, sheet: null }; }
};
const saveChords = async (key: EntryKey, sheet: string | null) => saveUserChords(await userDb(), key, sheet, Date.now());
const shareChords = (text: string, name: string) => shareFile(text, name, 'text/plain');
// Android reads at most 64 KiB of UTF-8 and drops a byte-order mark.
const readChordFile = async (file: File) => {
  if (file.size > 64 * 1024) return null;
  try { return (await readFileText(file)).replace(/^\uFEFF/, ''); } catch { return null; }
};
const readCard = async () => {
  try { return await readCardChoice(await userDb()); }
  catch { return { style: null, aspect: null }; }
};
const saveCard = async (style: string, aspect: string) => writeCardChoice(await userDb(), style, aspect);
// The reader waits up to 300 ms for the chosen font, so its lines do not move under the eye.
const fontsSettled = () => Promise.race([fonts.ready, new Promise<void>((resolve) => setTimeout(resolve, 300))]);
const readTypography = async () => {
  await fontsSettled();
  try { return await readReaderTypography(await userDb()); }
  catch { return readerTypography(null, null, null); }
};
const readBackground = async () => {
  try { return await readReaderBackground(await userDb()); }
  catch { return null; }
};
const readLayout = async () => {
  try { return await readReaderLayout(await userDb()); }
  catch { return 'CARDED'; }
};
const startKeepAwake = () => {
  let stopped = false;
  let release = () => {};
  if (supportsHomeScreenWakeLock()) {
    void userDb().then(readKeepScreenOn).then((enabled) => {
      if (enabled && !stopped) release = keepScreenAwake();
    }).catch(() => {});
  }
  return () => { stopped = true; release(); };
};
const readLocalSettings = async () => readLocalReaderSettings(await userDb());
// A layout lives in the Customizer's overrides too, so the look follows it (W-138).
const saveLocalSetting = async (key: ReaderLocalKey, value: number | string) => {
  await writeLocalReaderSetting(await userDb(), key, value);
  if (key === 'layout') await drawStoredLook().catch(() => {});
};
const readVisibility = async () => readReaderVisibility(await userDb());
const saveVisibility = async (key: ReaderVisibilityKey, value: boolean) => writeReaderVisibility(await userDb(), key, value);
const canKeepScreenOn = supportsHomeScreenWakeLock();
const loadAutoScroll = async (key: string) => readAutoScroll(await userDb(), key);
const saveAutoDuration = async (key: string, value: number | null) => writeSongDuration(await userDb(), key, value);
const saveTextSize = async (size: number) => writeReaderTextSize(await userDb(), size);
const saveLineSpacing = async (step: number) => writeReaderLineSpacing(await userDb(), step);
const prepareBackup = async () => exportBackup(await userDb(), Date.now());
const saveBackup = async (text: string) => {
  const saved = await shareFile(text, `Kuki Labu backup ${new Date().toISOString().slice(0, 10)}.json`);
  if (saved) {
    try { await markBackupSaved(await userDb(), text, Date.now()); await backupReminder.refresh(); }
    catch { backupReminder.unavailable(); }
  }
  return saved;
};
const inspectBackup = async (file: File) => {
  if (file.size > MAX_TEXT_CHARS * 4) return { kind: 'tooLarge' as const };
  try { return parseBackup(await readFileText(file)); } catch { return { kind: 'unreadable' as const }; }
};
const applyBackup = async (contents: BackupContents) => {
  const db = await userDb();
  const result = await restoreBackup(db, contents, Date.now(), () => crypto.randomUUID());
  await Promise.all([saved.refresh(), historyState.refresh(), setlists.refresh()]);
  recentSearches.connect(readRecentSearches(db), async (items) => writeRecentSearches(await userDb(), items));
  await drawStoredLook().catch(() => {});
  await drawTextScale().catch(() => {});
  void fonts.restore();
  return result;
};
// Only the approved production build receives the two masked key halves.
declare const __WEB_TRUST__: { publicKey: string; left: string; right: string; appVersion: number } | null;
const webTrust = __WEB_TRUST__;
const left = webTrust ? Uint8Array.from(atob(webTrust.left), c => c.charCodeAt(0)) : null;
const right = webTrust ? Uint8Array.from(atob(webTrust.right), c => c.charCodeAt(0)) : null;
const trust = webTrust && left && right ? { publicKey: webTrust.publicKey, keyId: 'web-1',
  packKey: Uint8Array.from(left, (byte, i) => byte ^ right[i]) } : null;
const hymnUpdates = createHymnUpdateFlow({ trust, appVersion: webTrust?.appVersion ?? 0, db: hymnsDb, installed: async () => {
  const loaded = await loadCorpus(await hymnsDb());
  return { dataVersion: loaded?.meta.dataVersion ?? 0, contentHash: loaded?.meta.contentHash ?? null };
},
  // Screens read the in-memory corpus: reload it from the database, or keep the committed copy.
  onImported: async (committed) => corpus.load(await hymnsDb().then(loadCorpus).catch(() => committed)),
});
const readEntry = async (key: EntryKey) => loadEntry(await hymnsDb(), key);

async function boot(): Promise<void> {
  const root = document.documentElement;
  root.dataset.mode = mode;
  // Only the Home Screen app keeps a corpus worth protecting from eviction.
  if (mode === 'homeScreen') void requestPersistence();
  try {
    const loaded = await loadCorpus(await hymnsDb());
    corpus.load(loaded);
    root.dataset.hymns = String(loaded?.records.length ?? 0);
    root.dataset.boot = 'ready';
  } catch {
    corpus.fail();
    root.dataset.boot = 'failed';
  }
}

// The inline boot script has set data-style; the browser bar follows the style's background.
// Read from the generated CSS, so the token tables stay out of the script bundle.
function applyThemeColour(): void {
  const colour = getComputedStyle(document.documentElement).getPropertyValue('--kl-bg').trim();
  if (colour) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
}

// IndexedDB is the truth for the look; <html> and the first-paint mirror follow it.
async function drawStoredLook(): Promise<void> {
  const { style, theme, overrides } = await readLook(await userDb());
  applyLook(style, theme);
  const { list, slider } = customAttrs(overrides);
  applyCustomLook(customCss(style, overrides), list, slider, String(overrides.iconPack ?? 'ROUNDED'));
  applyThemeColour();
  look.style = style;
  look.theme = theme;
  look.overrides = overrides;
}
// App text size (W-148): IndexedDB is the truth; <html> and the boot mirror follow it.
async function drawTextScale(): Promise<void> {
  const percent = await readAppTextScale(await userDb());
  applyTextScale(percent);
  look.textScale = percent;
}
const saveAppTextScale = async (percent: number) => { await writeAppTextScale(await userDb(), percent); await drawTextScale(); };
const saveCustom = async (overrides: UiVariantOverrides) => { await saveOverrides(await userDb(), overrides); await drawStoredLook(); };
// The Aa sheet and Show & hide change one or two choices in one transaction; the rest stay as
// stored, even when another change lands at the same time (W-140, W-69).
const patchLook = async (patch: UiVariantOverrides) => { await patchOverrides(await userDb(), patch); await drawStoredLook(); };
const pickLook = async (style: StyleName) => {
  const undo = await pickStyle(await userDb(), style);
  await drawStoredLook();
  return undo;
};
const undoLook = async (undo: PickUndo) => { await undoPick(await userDb(), undo); await drawStoredLook(); };

applyThemeColour();
// The icon pack's first render follows the mirror until IndexedDB answers (W-139).
const mirroredPack = mirroredIconPack();
if (typeof mirroredPack === 'string') look.overrides = { ...look.overrides, iconPack: mirroredPack };
// App text size: the boot mirror until IndexedDB answers (W-148).
look.textScale = mirroredTextScale();
app.mode = mode;
app.browser = detectBrowser();
app.link = `${location.origin}/`;
app.copyLink = () => copyText(app.link);
router.start();
mount(App, { target: document.getElementById('app')!, props: { pickLook, undoLook, saveCustom, patchLook, saveAppTextScale, hymnUpdates, storageEstimate, prepareBackup, saveBackup, inspectBackup, applyBackup, readLocalSettings, saveLocalSetting, readEntry, readFullChorus, readSolfaSetting, readChords, saveChords, shareChords, readChordFile, readCardChoice: readCard, saveCardChoice: saveCard, canShareImage: canShareFile, shareImage: shareOrDownload, readTypography, readBackground, readLayout, startKeepAwake, saveTextSize, saveLineSpacing, readVisibility, saveVisibility, canKeepScreenOn, loadAutoScroll, saveAutoDuration, shareText, copyText } });
void boot();
void drawStoredLook().catch(() => {}).finally(() => { look.ready = true; });
void drawTextScale().catch(() => {});
// Every adapter asks for the connection on each use, so a reopened one reaches it. If the very
// first open fails, the stores show as unavailable and connect on the next tap, key or return to
// the page instead of staying unavailable until a reload.
const retryUserStores = connectWhenOpen(userDb, () => {
  void fonts.connect({ read: async () => readFontPreset(await userDb()), save: async (preset) => writeFontPreset(await userDb(), preset),
    load: createFontLoader(readFontFile), use: useFont });
  void setlists.connect({
    read: async () => readSetlists(await userDb()), create: async (name) => createSetlist(await userDb(), name, Date.now(), crypto.randomUUID()),
    rename: async (id, name) => renameSetlist(await userDb(), id, name), remove: async (id) => deleteSetlist(await userDb(), id),
    add: async (id, key) => addSetlistEntry(await userDb(), id, key), removeEntry: async (id, key) => removeSetlistEntry(await userDb(), id, key),
    move: async (id, from, to) => moveSetlistEntry(await userDb(), id, from, to),
    importList: async (name, keys) => importSetlist(await userDb(), name, keys, Date.now(), crypto.randomUUID()), share: shareSetlist,
  });
  void historyState.connect({ read: async () => readHistory(await userDb()), record: async (key) => recordHistory(await userDb(), key, Date.now()),
    clear: async () => clearHistory(await userDb()), restore: async (rows) => restoreHistory(await userDb(), rows), remove: async (key) => removeHistory(await userDb(), key),
  });
  void saved.connect({
    read: async () => readSaved(await userDb()), add: async (key) => addFavourite(await userDb(), key, Date.now()), remove: async (key) => removeFavourite(await userDb(), key),
    create: async (name) => createCollection(await userDb(), name, Date.now(), crypto.randomUUID()), rename: async (id, name) => renameCollection(await userDb(), id, name),
    deleteCollection: async (id) => deleteCollection(await userDb(), id), addTo: async (id, key) => addToCollection(await userDb(), id, key, Date.now()),
    removeFrom: async (id, key) => removeFromCollection(await userDb(), id, key), undo: async (value) => undoSaved(await userDb(), value, Date.now()),
  });
  recentSearches.connect(userDb().then(readRecentSearches), async (items) => writeRecentSearches(await userDb(), items));
  backupReminder.connect({ observe: async () => observeBackup(await userDb(), Date.now()), enable: async (value) => setReminderEnabled(await userDb(), value, Date.now()) });
  setInterval(() => { void backupReminder.refresh(); }, 60_000);
}, () => {
  fonts.unavailable(); setlists.unavailable(); historyState.unavailable(); saved.unavailable(); recentSearches.unavailable(); backupReminder.unavailable();
});
for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => { void retryUserStores(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void retryUserStores(); });
void registerServiceWorker().then((updates) => updates?.onReady(() => app.offerUpdate(() => updates.apply())));
