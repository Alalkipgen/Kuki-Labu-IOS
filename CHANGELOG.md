# Changelog

Reader-visible changes of Kuki Labu for iPhone. Each line starts with the feature name.
The version's line in About also names the Android version it matches.

## [Unreleased]

### Changes
- Customize theme: browser and Android Back with unapplied changes now ask to discard them instead of losing them.
- Library, Search and Saved paging: a press released off the page (or never heard) no longer leaves the next sideways drag stuck.
- Search: "Show all" now applies only to the query and book filter it was pressed in; a new query or filter starts collapsed at 25 rows again.
- Storage: if iOS closes the app's database connection (or opening it fails once), favourites, setlists, history and settings reopen it on next use instead of failing until a reload.
- Library: the empty Library's download card sits clear of the status bar as a card with an icon, a two-line title and a readable button in every state.
- Update ready: on the Library it now sits clear above the # button, and in the reader it sits above the dock, hidden in Focus mode, instead of covering them.
- Customize theme: Lyrics page layout tiles draw each layout as a mini page, like the Aa sheet; Settings no longer has a separate Look row (layout and page colour stay in the reader's Aa sheet).
- Settings: Show & hide now has Android's Lyrics page and Home sections, with icons, and switches for Hymn of the Day and the Continue card on Home.
- UI chrome (labels, buttons, sheets, rows, tab bar, number pad) now sizes text in rem under one app scale on the root, ready for an App text size setting; nothing moves at the default size (W-147).
- Settings: App text size under Reading, as on Android: 80, 90, 100, 115 or 130 % scales the app's labels, buttons, sheets, rows and tab bar from the first frame; lyrics keep the reader's own text size; restored with backups (W-148).

## [1.0.1]

### Changes
- Library: download hymns directly from the empty Library, with progress and retry feedback.

## [1.0.0]

### Changes
- Reader: the Aa sheet's Look picks the lyrics header, verse and chorus from drawn samples, as on Android; Customize theme draws them too.
- Icon packs: pick one of Android's six icon packs in Customize theme; the tab bar, Search field and favourite hearts follow at once, offline and in backups.
- Settings: Customize theme, Android's Style Customizer: card style, corners, borders, blur, accent, sliders, list, book bar, dock, number badges and the lyrics page's header, verse, chorus, dock and buttons, with Apply, Reset and Undo.
- Library, Search and Saved: swipe sideways between books, book filters and tabs, as on Android.
- Reader: the ⋮ sheet adds Share text, Copy, Add to setlist and Add to collection.
- Build: raise the v1.0 bundle ceiling to 175 KiB gzip for full Android parity (Style Customizer, icon packs, swipe paging).
- Reader: Android's floating top bar, number chip, chorus card and single-row dock, with text, Show, auto-scroll and look in the Aa Reading sheet.
- Settings: Android's grouped rows with icons and values, and sheets for text, auto-scroll, show & hide and look; Saved gets Favourites, Setlists and History tabs.
- Glass surface: Android's glass look on every tab: the style's colour canvas, frosted cards and a floating tab bar; Library gains a Continue card and Search a book bar filter and Recently opened.
- Build: raise the v1.0 bundle ceiling to 145 KiB gzip for the Android design parity makeover.
- Preview: a test copy with made-up hymns can be published from GitHub for checking on phones.
- Fonts: choose one of Android's 20 fonts in Settings; Inter works offline and others are saved when chosen.
- Build: review the on-demand font download before any font can be fetched.
- Settings: pick one of 20 looks on the Theme screen, with Undo when your customizations reset.
- Looks: the chosen or restored style is drawn at once, checked for readable contrast in all 20 styles.
- Reader: share a verse or the chorus as a lyric card picture from the ⋮ sheet.
- Share: draw Android's lyric card (8 colours, 3 sizes) on the device.
- Reader: share and import your chords as .cho files.
- Build: the lyric card must pass a repeat-mark and pre-rendered sharing check before it ships.
- Reader: add and edit your own chords word by word, with the key's chord palette.
- Reader: show chords over the words with the key; turn them off in the reader or in Settings.
- Settings: check for hymn updates and see storage used; downloads stay off until release trust is approved.
- About: show source and privacy links, book credits, and offline licence texts.
- Backup: optionally remind on this device when changed data has not been backed up for 30 days.
- Backup: save and restore user data in the Android-compatible file format.
- Reader and Saved: fix navigation, share cancellation, undo feedback and safe-area edge cases.
- Build: raise the all-chunks static bundle gzip budget to 100 KiB.
- Build: set 125 KiB gzip as the v1.0 bundle ceiling; the style customizer is the first cut.
- Saved: share setlists and import them from files or pasted text.
- Saved: run a setlist with navigation and optional auto-advance.
- Saved: create and edit ordered setlists on this device.
- Saved: browse recent hymns by day and clear or restore reading history.
- Saved: favourite hymns, manage collections, and undo removals.
- Settings: choose default auto-scroll timing, reader layout, and page background locally.
- Reader: swipe between hymns and use a unified floating navigation and auto-scroll dock.
- Reader: indent wrapped lyric continuations in non-centered layouts.
- Reader: folded choruses preview the first line without repeat marks.
- Reader: non-default choruses show the repeat symbol and aligned label.
- Reader: apply layout-aware frames to non-default choruses.
- Reader: Split Cards and Apple Glow show contrast-aware verse badges.
- Reader: show contrast-aware verse badges in the non-split layouts.
- Reader: prepare contrast-aware colors for layout verse badges.
- Reader: Apple Glow uses its theme-aware gradient.
- Reader: Split Cards and Apple Glow place verses on card surfaces.
- Reader: Manuscript separates verses with a subtle accent rule.
- Reader: Manuscript uses its paper and ink colors.
- Reader: Stage Pro centers bold lyrics on its dark page.
- Reader: Spotify Full uses its blue gradient and bold, light lyrics.
- Reader: Editorial Drop places a large verse number beside each stanza.
- Reader: Minimal Zen shows a small verse number above each stanza.
- Reader: a saved centered layout aligns the heading, verses and chorus.
- Reader: auto-scroll with per-hymn timing, start delay, and touch pause.
- Reader: enter and exit focus mode with a button or double tap.
- Settings: choose reader sol-fa, full chorus, and supported keep-screen-on behavior.
- Settings: choose reader text size and line spacing on this device.
- Reader: keep the screen awake on supported iOS Home Screen apps.
- Reader: move to the previous or next existing number in the same book.
- Reader: saved page tints and Night use their Android page and text colors.
- Reader: open a hymn from Library or Search; its verses, chorus and repeat marks are shown.
- Search: find by number or words, filter by book, and keep recent searches on this device.
- Home Screen: added to the Home Screen, Kuki Labu has its Android icon and opens as its own app.
- Number keypad: tap # in Library, type a number, check the title and open it.
- Library: each book's hymns by number or A–Z, with a book switcher; the hymn page is not built yet.
- Install guide: a browser tab shows how to add Kuki Labu to the Home Screen.
- In-app browsers: they now ask to open the link in Safari, with Copy link.
- App: Library, Search, Saved and Settings tabs, each keeping its place; Saved and Settings are still empty.
- App: screens use Android's 20 styles, and "Update ready" with Reload appears when a new version has arrived.
- Phase 3 verification: the reader must show repeat marks and read them aloud in words.
- Phase 3 verification: the search screen must show Android's golden search results.
- Offline: the app shell is saved on the phone and starts without a connection; it has no screens yet.
- Storage: the installed app asks the phone to keep its data.
- App mode: the app can tell a Home Screen app, an in-app browser and a browser tab apart; the screens for them are not built yet.
- Phase 2 verification: the app shell must pass network, service-worker, size and offline checks.
- Theme: Android's 20 styles are in place as data; screens do not use them yet.
- Hymn updates: a checked pack now replaces the stored hymns in one step, or changes nothing; downloading is not built yet.
- Hymn updates: unsigned or altered update lists are refused; downloading is not built yet.
- Hymn updates: the app can open sealed hymn packs and refuses altered ones; downloading is not built yet.
- Storage: hymn data and your own data are kept in separate on-phone databases; no screen uses them yet.
- Phase 2 verification: storage and pack work must pass required tests and Android compatibility checks.
- Phase audit: feature gates identify source files relative to the repository.
- Chord palette: Android-compatible note spelling and chord suggestions are in place; the chord UI is not built yet.
- Chord sheet: Android-compatible parsing, chord editing and lyric alignment are in place; chord UI is not built yet.
- Phase 1 verification: every documented shared domain vector must be pinned before advancing.
- Hymn updates: Android-compatible manifest policy is in place; signed pack verification and update UI are not built yet.
- Settings restore: Android-compatible typed settings and phone-first merges are in place; restore UI is not built yet.
- UI variants: Android-compatible settings defaults and saved-theme behavior are in place; the settings UI is not built yet.
- Search groups: Android-compatible ordering and collapsed-group limits are in place; the search UI is not built yet.
- Search service: Android-compatible phrase, no-space and snippet orchestration is in place; the search UI is not built yet.
- Settings model: Android backup keys and default values are represented; settings UI is not built yet.
- Entry rows: Android-compatible composite-key resolution is in place; the library UI is not built yet.
- Solfa line: Android-compatible notation and display rules are in place; the reader UI is not built yet.
- Share text: Android-compatible section and chorus formatting is in place; share UI is not built yet.
- Setlist run: Android-compatible position and neighbour rules are in place; the setlist UI is not built yet.
- Setlist ordering: Android-compatible move and restore rules are in place; the setlist UI is not built yet.
- Hymn of the Day: Android-compatible deterministic rotation is in place; the library UI is not built yet.
- Search snippet: Android-compatible line selection and highlights are in place; the search UI is not built yet.
- Auto-scroll math: Android-compatible timing and per-song durations are in place; reader wiring is not built yet.
- Recent searches: Android-compatible ordering and restoration are in place; the search UI is not built yet.
- Title case: Android-compatible title display rules are in place; the library UI is not built yet.
- Reading format: Android-compatible spacing and text-size rules are in place; settings UI is not built yet.
- History days: Android-compatible day grouping is in place; the history UI is not built yet.
- Search suggestions: Android-compatible spelling suggestions are in place; the search screen is not built yet.
- Page swipe: Android-compatible gesture thresholds and edge resistance are in place; the reader UI is not built yet.
- Search: Android-compatible no-space matching and highlight spans are in place; the search screen is not built yet.
- ChordPro: Android-compatible chord parsing and alignment are in place; the chords UI is not built yet.
- Setlist share: Android-compatible file encoding and import validation are in place; sharing UI is not built yet.
- Backup: Android-compatible file encoding and synthetic round-trip verification are in place; the restore UI is not built yet.
- Search: zero-average fixture lengths no longer cause a non-finite score.
- Book order: Android-compatible ordering is in place; library UI is not built yet.
- Search: the phrase-ranking domain core matches the fixture golden set; the search screen and remaining search features are not built yet.
- Book bar: Android-compatible short names and label selection are in place; the UI is not built yet.
- Number jump: Android-compatible input parsing is in place; the keypad is not built yet.
- Backup: v1 uses backup files; Google Drive sync is out of scope.
- iOS support: minimum version set to iOS 15.4; device testing remains pending.
