# Decisions

Numbered, dated, append-only. A newer entry that names an older one supersedes it; no entry is
deleted or renumbered. This repo's decisions are **W-n**; the Android repo's are cited as
**"Android D-n"**. Every entry starts with its feature or subject name (AGENTS.md §3), and code
cites a decision only after naming the feature.

- **Separate repository (W-1, 2026-12-22).** The iPhone web app lives in its own repository,
  `Alalkipgen/Kuki-Labu-IOS`, not in a `web/` folder of the Android repo (owner). Plan v3's monorepo
  layout is replaced by the layout in docs/ARCHITECTURE.md §3. The Android repo changes only through
  its own PRs (docs/UPSTREAM.md §7).

- **Public web edition (W-2, 2026-12-22).** The three books are published on the web as a public
  Home Screen web app (owner, OD-1 option A). Supersedes, for the web, the discontinuation of the
  first companion PWA (Android D-37) and the GitHub Pages hosting of Android D-3. Only books that
  Android releases publish are included (rights status `permission`, `public-domain` or
  `owner-decision`, proofread ≥ 1). The pack is sealed and carries the owner's notice; this is
  deterrence, not secrecy, because the key ships in the JavaScript (docs/DATA.md §8). An
  access-code edition (OD-1 option B) stays designed in docs/PLAN.md §2 in case the publisher
  objects. Android records a matching decision in its own repo.

- **Permanent origin `kuki-labu.pages.dev` (W-3, 2026-12-22).** The app is served from Cloudflare
  Pages at `https://kuki-labu.pages.dev`, free, with no paid domain (owner, OD-2 option 2). The
  origin holds every reader's data, so it never changes: the Pages project `kuki-labu` is created
  first (Phase 0) and is never deleted or renamed. Consequences: no custom firewall or rate-limit
  rules (none exist for `pages.dev`); `_headers` and `_redirects` give the security headers and
  routing; a mirror on another origin is a separate install with separate data; GitHub Pages is not
  used for the app (a shared origin with no custom headers).

- **Android is the source of truth (W-4, 2026-12-22).** Domain behaviour, design (tokens, sizes,
  styles, themes, strings), the backup file format and the shared test vectors are defined in
  `Alalkipgen/Kuki-Labu` (owner). This repo ports them and never redefines them; a change of shared
  behaviour starts as an Android PR. Web-only behaviour (iOS platform layer, service worker, install
  guide) is defined here.

- **Upstream pin and shared vectors (W-5, 2026-12-22).** `upstream.lock.json` pins one Kuki-Labu
  commit. Vectors, `strings.xml` and the public web signing key are vendored into read-only
  `upstream/` with SHA-256 hashes; the fixture corpus, golden-search set, font TTFs and data tools
  are fetched at the same commit into gitignored `.upstream/`. Android generates the vectors from
  Kotlin (`SharedVectorsTest`, check and update modes) under `fixtures/test-vectors/`. A weekly
  `upstream-watch.yml` opens a draft bump PR with a change summary; a bump merges only with the
  TypeScript changes that make every vector pass. Details: docs/UPSTREAM.md.

- **No hymn text, keys or secrets in this repo (W-6, 2026-12-22).** Owner rule. No real lyric line
  or hymn title in any file, test, vector, screenshot, log, issue or PR. The fixture corpus is not
  committed either, because it pins short phrases Android's device tests quote. No pack key, private
  key or token: fixture builds seal with a throw-away key made during the build; the only key
  material here is the public web signing key.

- **Web channel and keys (W-7, 2026-12-22).** The web pack is Android's release pack JSON
  (`pack_data.py --release --require-real`), sealed with a new key id `web-1` and signed by a new
  web signing key through `publish_pack.py --channel web` (resolves OD-3 and OD-6). Both private
  keys, the read-only data deploy key and the Cloudflare token live only in this repo's `web`
  environment; the owner approves every deploy. The pack and manifest are served from the app's own
  origin under `/pack/`, because GitHub release downloads send no CORS headers (tested 2026-12-22).
  A deploy refuses data older than Android's newest hymn update.

- **Web stack (W-8, 2026-12-22).** Svelte 5 + TypeScript + Vite; a hand-written service worker; a
  60-line IndexedDB wrapper; `fflate` (inflate only, loaded only where `DecompressionStream` is
  missing). Dev and CI only: `svelte-check`, `vitest`, `fake-indexeddb`, `@playwright/test`,
  `wrangler`. Not used: Tailwind, `idb`, Workbox / `vite-plugin-pwa`, Kotlin/JS or Kotlin/Wasm
  (stdlib size; Wasm GC needs Safari 18.2+), any CDN. If bm25 parity fails in the Phase 0 spike,
  sqlite-wasm needs its own decision.

- **Feature names first (W-9, 2026-12-22).** The Kuki-Labu harness rule (owner): reports, docs,
  code comments, commits, PRs and issues name the feature first; an ID may follow but never explains
  the work alone ("Repeat marks: … (Android D-205)", never "Implemented D-205"). Decisions here are
  `W-n`, Android's are "Android D-n", open owner decisions are `OD-n`. Feature names:
  docs/DESIGN.md §12.

- **Backup reminder (W-10, 2026-12-22).** Without Drive sync, the backup file is the only copy of
  a reader's data outside the phone, and iOS may clear a web app's storage. A quiet card in Saved
  and Settings asks for a backup when there are changes and the last backup is over 30 days old. It
  is web-only; its strings live in `strings/web.xml`.

- **Hymn updates by hand; the pack is never cached by the service worker (W-11, 2026-12-22).**
  As on Android (Android D-172), the reader starts every hymn-update check; there is no background
  check. The service worker updates only the app shell and fonts; the corpus lives only in
  IndexedDB, written in one transaction.

- **Origin guard (W-12, 2026-12-22).** A production build downloads hymns only when it runs on
  `https://kuki-labu.pages.dev`; on any other host (a deployment's hash URL, a copy) it shows
  "Open kuki-labu.pages.dev". This keeps every reader's data on the one permanent origin.

- **UI strings from Android (W-13, 2026-12-22).** `src/strings.gen.ts` is generated from the
  vendored Android `strings.xml` (the Android rule that every UI string is a resource, Android D-13)
  plus `strings/web.xml` for web-only text in the same format; a list excludes Android-only strings.
  CI regenerates the file and fails on a difference.

- **Licence (W-14, 2026-12-22).** The code is Apache-2.0, as Android's, because it ports Android's
  code. Fonts are SIL OFL 1.1 (Android's files and texts). Hymn texts are not covered by the code
  licence and are not in this repo.

- **iOS floor (W-15, 2026-12-22).** The owner chose iOS 15.4 as the minimum supported
  version (OD-4). Use feature detection and the planned fallbacks, including fflate for gzip.
  The choice does not claim that devices have passed: the floor-device spike and the release
  QA matrix still require testing on real devices.

- **Pre-launch deployment deferral (W-16, 2026-12-22).** The owner deferred the Cloudflare
  project reservation, production environments, credentials and web signing public key until
  pre-launch. This supersedes W-3's instruction to reserve the project first, not the chosen
  permanent origin or the origin-change rule. Fixture development, tests and preview checks use
  throw-away keys and do not wait for production secrets or the production web public key.
  Before any real-data production deployment, the owner must reserve or reconfirm the origin,
  create the protected environments and keys, and complete the web channel work. If the chosen
  name is unavailable, an owner decision is required before choosing a different origin.

- **Drive sync scope (W-17, 2026-12-22).** The owner decided that Google Drive sync is
  out of scope for v1 (OD-5). Readers use the backup file for transfers and recovery.
  Do not build a Drive integration or require the former Phase 5 spike for v1; a later
  release needs a new owner decision before adding sync.

- **Phase verification (W-18, 2026-12-22).** Before advancing from any phase, run
  `node tools/audit-pwa.mjs --phase <N>` and fix the root cause of every failure. Checks for
  features not yet reached report not applicable; missing applicable verification fails closed.
  No test, security check or real-device result may be skipped, replaced with a stub or fabricated.
  Child checks retain their output, including failures; tests must not log hymn text or secrets.

- **Phase 0 device gate (W-19, 2026-12-22).** The owner moved physical iPhone testing out of
  the automated Phase 0 gate. The gate runs the floor-spike build and Playwright WebKit tests;
  real iOS 15.4, 17 and 18.4+ device results remain mandatory before production in Phase 6.
  Desktop WebKit and simulated sharing are not evidence of real-iPhone behavior.

- **Unicode parity scope (W-20, 2026-12-22).** The owner accepted continuing Phases 0–5 with
  Android Normalize issue #262 unresolved. The existing shared vectors and fixture tests remain
  mandatory; passing them does not establish parity for all Unicode or on-device runtimes.
  The upstream issue remains open and no behavior difference is concealed.

- **Scaffold toolchain (W-21, 2026-12-22).** Pin Svelte 5, Vite, the Svelte Vite plugin,
  TypeScript, svelte-check and Vitest for the stack in W-8. The initial Vite build compiles the
  existing pure normalization module; it is a toolchain check, not an app shell or bundle-budget
  result. The real shell and its size checks are required when the shell is implemented.

- **String XML parsing (W-22, 2026-12-22).** Use pinned `@xmldom/xmldom` only during
  generation to parse Android and web resource XML. Reject unsupported markup and escapes instead
  of guessing. Generated output is checked byte-for-byte in CI; this dependency is not served to
  readers. Android-only app-update and Drive strings are excluded explicitly.

- **Backup interoperability tooling (W-23, 2026-12-22).** Use the pinned Kotlin JVM compiler,
  serialization compiler plugin and runtime solely in CI and developer tests to compile the exact
  Android backup source at the pinned commit. Download version-pinned Maven artifacts and verify
  their SHA-256 digests before use; do not serve them in the app. The initial smoke test uses only
  synthetic data and verifies Android's codec in isolation. It is not an Android–web round trip
  and does not satisfy the Phase 1 backup gate.


- **Backup round-trip verification (W-24, 2026-12-22).** The Phase 1 backup gate runs actual
  Android–web–Android and web–Android–web checks against the pinned Android codec, using synthetic
  content only. Java 17 formatting and hexadecimal number parsing have deterministic comparisons
  against the real Java 17 JVM; CI pins that major version, and an interoperability mismatch fails the gate. These tests do not establish
  real-device behavior or complete the remaining Phase 1 ports.

- **Setlist sharing (W-25, 2026-12-22).** Shared files use Android's JSON format, bounded
  names, 64 KiB text limit and 500 distinct entry limit. Entries retain book and number together.
  Upstream-generated vectors are synced at the pinned commit and run without exclusions.

- **ChordPro parsing (W-26, 2026-12-22).** Chord tokens, UTF-16 marker offsets, line
  alignment and word grouping follow Android. Invalid or misaligned input is rejected rather
  than showing chords against different text. Synced Android vectors remain mandatory.

- **No-space search (W-27, 2026-12-22).** Compact-line matching, query eligibility, book-number
  exclusions and UTF-16 highlight spans follow Android. Unmatched spelling variants may have no
  highlight; all synced search and backup edge vectors remain mandatory.

- **Page swipe math (W-28, 2026-12-22).** Gesture following, unavailable-neighbour resistance
  and settle thresholds follow Android Float32 arithmetic and its synced vectors. Reader gesture
  wiring and physical-iPhone testing remain separate work.

- **Search suggestions (W-29, 2026-12-22).** Suggestions follow Android normalized tokens,
  UTF-16 edit distance and vocabulary iteration order for ties. Synced suggestion vectors remain
  mandatory; search UI is separate.

- **History days (W-30, 2026-12-22).** History grouping uses Android day boundaries and stable
  ordering, retaining book-number identity. The synced history vectors remain mandatory.

- **Reading format (W-31, 2026-12-22).** Spacing and text-size parsing follow Android Float32
  rounding and Kotlin integer rules. The synced reading-format vectors remain mandatory.

- **Title case (W-32, 2026-12-22).** Display and casing follow Android splitting, trimming
  and UTF-16 character rules. The synced title-case vectors remain mandatory.

- **Recent searches (W-33, 2026-12-22).** Recent-query ordering, capacity and case-insensitive
  comparisons follow Android. The synced recent-searches vectors remain mandatory.

- **Auto-scroll math (W-34, 2026-12-22).** Timing, clamping and per-book song durations follow
  Android math. Synced auto-scroll vectors remain mandatory; reader wiring is separate.

- **Search snippet (W-35, 2026-12-22).** Selection, highlighting and snippet windows follow
  Android phrase-first and UTF-16 rules. Synced snippet vectors remain mandatory.

- **Hymn of the Day (W-36, 2026-12-22).** Deterministic rotation and ordering follow Android
  with signed epoch-day precision. Synced daily-hymn vectors remain mandatory.

- **Setlist ordering (W-37, 2026-12-22).** Reordering, restore and position rules follow Android
  and use book-number identity. Synced setlist-order vectors remain mandatory.

- **Setlist run (W-38, 2026-12-22).** Run position and neighbouring entries follow Android
  composite-key lookup. Synced setlist-run vectors remain mandatory.

- **Share text (W-39, 2026-12-22).** Text and section formatting follow Android with the source
  text preserved. Synced share-text vectors remain mandatory; share UI is separate.

- **Solfa line (W-40, 2026-12-22).** Key notation and start-text display follow Android.
  Synced solfa-line vectors remain mandatory; reader UI is separate.

- **Entry rows (W-41, 2026-12-22).** Resolution follows Android's explicit composite map key,
  preserving requested order and missing entries. Synced entry-rows vectors remain mandatory.

- **Settings model (W-42, 2026-12-22).** The 23 Android-backed keys retain their types and
  Android defaults; absent optional values stay absent. Restore and settings UI are separate.

- **Search service (W-43, 2026-12-22).** Search applies Android's book-filtered fallback,
  global FTS statistics and 150-result snippet limit. Golden and SQLite fixture checks remain mandatory.

- **Search groups (W-44, 2026-12-22).** Result groups and collapsed caps follow Android,
  preserving original hit order. Synced search-groups vectors remain mandatory.

- **UI variants (W-45, 2026-12-22).** Override defaults, reader choices and saved-theme
  handling follow Android. Synced ui-variants vectors and Kotlin codec checks remain mandatory.

- **Settings restore (W-46, 2026-12-22).** Android-backed settings restore with typed input,
  Android reset rules and phone-first merging. Preserve original unquoted literals for typed restore.

- **Hymn manifest policy (W-47, 2026-12-22).** Shared structural validation follows Android;
  web updates additionally require a release pack, matching version tag and settled rights.
  Signature, size and hash verification remain mandatory before any pack import (W-7).

- **Phase 1 vector gate (W-48, 2026-12-22).** Every documented Phase 1 shared vector must
  be pinned and exercised before advancing; file presence alone is insufficient.

- **Chord sheet (W-49, 2026-12-22).** Chord sheet parsing, editing and repeat-marker rebasing
  follow Android, including Unicode word boundaries. Synced chord-sheet vectors remain mandatory.

- **Phase audit source paths (W-50, 2026-12-22).** Feature detection uses repository-relative
  paths, preventing a parent directory from activating future gates. Existing checks stay mandatory.
- **Chord palette (W-51, 2026-12-22).** Note spelling, scales and chord suggestions follow
  Android. Synced chord-palette vectors remain mandatory.

- **Phase 2 data gates (W-52, 2026-12-22).** The phase audit replaces its two "not implemented"
  placeholders for IndexedDB and pack verification with real checks. Once a listed source exists,
  its feature is detected or phase 2 is audited, the planned module and its test suite are both
  required, with no disabled or focused cases. A `compat` CI job compares sealed packs and manifest
  signatures with Android's `PackSeal.java` at the pin. No existing check is removed. Service worker,
  header, budget and offline-reload checks stay unimplemented and still fail closed.

- **Storage databases (W-53, 2026-12-22).** `kuki-hymns` and `kuki-user` version 1 follow
  docs/ARCHITECTURE.md §6, with entry rows keyed by book and number. `data/db.ts` is the only
  wrapper: a transaction resolves after commit, a failure writes nothing, and asynchronous work
  is refused. `fake-indexeddb` 6.2.9 is a test-only dependency (W-8).

- **Sealed pack (W-54, 2026-12-22).** `data/packOpen.ts` follows Android's `PackCipher`: header
  checks, key id, AES-256-GCM with the header as additional data and a 32 MiB plaintext limit.
  `tools/seal.mjs` writes the same bytes and both are compared with `PackSeal.java` at the pin.
  `fflate` 0.8.4 is a runtime dependency for iOS below 16.4. It is bundled statically because
  dynamic imports are not allowed; since it skips the gzip trailer, the app checks CRC32 and size
  as Android's reader does. Opening a pack is not authenticity; the signed manifest is.

- **Manifest signature (W-55, 2026-12-22).** `data/manifest.ts` verifies ECDSA P-256 over the exact
  manifest bytes before parsing, accepts only strict DER and padded base64, then applies the web
  policy (W-47). The public key and key id come from the build; no web key exists yet (W-16).
  Pack size, hash, opening and counts are checked by the importer.

- **Importer (W-56, 2026-12-22).** `data/importer.ts` checks in Android's order (manifest, size,
  SHA-256, opening, header, content, counts) and replaces all hymn stores in one transaction, which
  never lowers the installed version. `songs` keeps the pack's song so the index can be rebuilt with
  writer aliases when `INDEX_FORMAT` (2, as Android) changes. No-space data is not stored; it is
  derived from the song lines when searched, as Android builds it lazily. A pack that repeats a
  number in a book is refused, because storage keys on it (W-4). Downloading is not built.

- **Theme tokens (W-57, 2026-12-22).** The pin moves to `757b3b5` for `theme-tokens.json`.
  Android's `baseStyleFor` returns a style's base tokens for all eight non-DYNAMIC themes and both
  system modes, so iPhone does the same. DYNAMIC is unavailable, drawn as SYSTEM and kept in
  storage. Tokens are generated from the vector, like strings; CSS variables and the boot script
  belong to Phase 3.

- **Fixture build data (W-58, 2026-12-22).** `npm run fixture:build` writes a sealed, signed pack of
  Android's synthetic fixture to `dist/fixture-data/`, with keys made for that run. The fixture
  declares no settled rights and no proofreading, and a web build imports only settled release
  packs, so the tool marks a temporary copy `owner-decision` and proofread. It refuses any data
  whose manifest does not say `fixture: true`. `trust.json` holds the run's pack key and public key
  for the fixture app build, which does not exist until the app shell does; neither is ever
  committed.

- **App-shell gates (W-59, 2026-12-22).** Network and user-agent use stay forbidden except in
  `src/sw.ts` (fetch only) and `src/platform/env.ts`. The worker is checked as built, because
  iOS 15.4 runs only classic workers: `tools/sw-contract.mjs` executes `dist/sw.js` with fake
  caches and requests. The offline reload and size budget checks replace their placeholders.
  Hymn downloads and security headers stay unimplemented and fail closed.

- **Environment detection (W-60, 2026-12-22).** `platform/env.ts` returns `homeScreen`, `inApp` or
  `browser` (docs/DESIGN.md §8). Home Screen mode comes from `navigator.standalone` or the
  standalone display mode, checked first. In-app browsers are named by their user-agent token, or
  by an iPhone or iPad web view that does not say `Safari/`. An in-app browser that copies Safari's
  user agent is seen as a browser tab and still gets the install guide.

- **Offline app shell (W-61, 2026-12-22).** The service worker serves only the files listed at
  build time and adds nothing at run time. The document is cached as `/` and is not revalidated in
  the background: a new version arrives as a whole new worker. Pack paths are ignored in any
  letter case or percent-encoding. The owner deferred the "Update ready" prompt to Phase 3, so
  `src/ui/` stays out of Phase 2 until the UI strings check exists; until then a new version
  starts after the app has been closed. Until screens exist, `src/main.ts` reports boot state as
  data attributes on `<html>`.

- **UI strings check (W-62, 2026-12-22).** All reader-visible and spoken text in `src/ui/` comes
  from `src/strings.gen.ts`. `tools/audit-ui-strings.mjs` replaces the placeholder gate; it runs in
  `npm run check`, and the phase audit requires it once `src/ui/` exists or at phase 3.

- **Web manifest and icon (W-63, 2026-12-22).** The owner split the static manifest and icon out of
  the web-channel work so the install guide can rely on a standalone app. The icon is Android's
  default launcher artwork (the Lyre), pinned in `upstream.lock.json` and copied at build time;
  one 512 px PNG serves the manifest and `apple-touch-icon`. Launch colours are Android's splash
  sky. Deploy, headers, robots, keys and publishing stay with web-channel, blocked until the owner
  approves.

- **Production search gate (W-64, 2026-12-22).** The golden set is checked on the real screen, not
  only the domain index. The WebKit spec and fixture setup are gate files in `tools/`; the search
  screen meets the page contract in `docs/AUDIT.md`.

- **Reader repeat-mark gate (W-65, 2026-12-22).** Pills, group bars and spoken text are checked on
  the built reader in WebKit, using the fixture's marked hymns and Android's strings.

- **Update ready and theme boot (W-66, 2026-12-22).** Reload posts `SKIP_WAITING` to the waiting
  worker and reloads when it takes over; nothing else skips waiting. The boot script reads the
  `kl.ui_style` and `kl.theme` mirrors; the 20 styles' CSS is generated from the tokens at build.
  Inter font files are not shipped yet; the system font stands in.

- **Tab history (W-67, 2026-12-22).** A tab tap replaces the history entry and an opened screen pushes
  one, so Back returns to the tab below; a deep link's Back opens the Library. All four tabs stay
  mounted and scroll in their own containers. Tab icons are Android's default pack paths.

- **Install guide and in-app gate (W-68, 2026-12-22).** Steps vary by browser, read from the user
  agent in `platform/env.ts`; they use text and line icons, not screenshots. The welcome screen and
  first download wait for the web signing public key (Phase 2 item 8) and a download network gate.

- **Library (W-69, 2026-12-22).** `state/corpus.svelte.ts` holds the loaded hymns and `state/library.ts`
  turns them into rows with the shared domain rules, so screens never read storage. Book order, both
  sorts and the book bar follow Android; each book and order keeps its own scroll place (Android D-41).
  Hymn of the Day stays off until its setting arrives with the style customizer. *Updated
  2026-12-26:* Settings › Show & hide has Android's two sections, the lyrics page (with row icons)
  and Home, whose Show Hymn of the Day and Show Continue card switches are the look's
  `showHymnOfDay` / `showContinueCard` overrides. App hands them to the Library once the stored look
  has been read, so a hidden card never flashes on launch. They change through one-transaction
  `patchOverrides` (also the Aa sheet's path), so a quick second change, a theme switch, the
  Customizer, Reset and backup/restore keep them. The switches take no busy lock: each toggle is
  queued and written in turn (`state/homeCards.ts`), so a quick second toggle is saved, not dropped. Keep screen on stays iOS 18.4+ Home Screen only
  (W-79, W-81).

- **Number keypad (W-70, 2026-12-22).** The Library's # button opens Android's Go to hymn number
  sheet as a modal `<dialog>` with its own keys, so the iOS keyboard never opens. Swiping changes the
  book and keeps the number; holding delete clears it. Android's key lean and haptics are left out.
  The reader's number opens the same sheet once the reader is built.


- **Search gate and no-space results (W-71, 2026-12-22).** The fixture golden set covers exact
  search hits. The production gate also checks separately vector-tested no-space matches after
  those hits when fewer than three exact results exist. It keeps every golden hit and its order;
  the extra expectation uses the domain no-space implementation, so its vector suite remains
  essential independent coverage. This is a gate-only change for owner review.

- **Search screen (W-72, 2026-12-22).** The screen composes the pinned search, grouping, number-jump,
  no-space, snippet and suggestion rules over the loaded corpus. Recent searches use the Android
  newline-delimited setting in the user database. The Search UI remains subject to the production
  search gate and its separately reviewed no-space expectation.

- **Repeat marks presentation (W-73, 2026-12-22).** A state adapter prepares Android's parsed
  pieces, group positions and generated spoken strings for a lyric-line component. The component
  is not yet wired to the reader; the existing WebKit reader gate remains required when it is.

- **Reader core (W-74, 2026-12-22).** The reader loads a full entry by book and number, discards
  stale results on route changes, presents its default verse and chorus with repeat marks, and opens
  the existing number keypad from the header. Repeated choruses follow the stored full-chorus
  setting (default true).
  Other reader layouts, reading controls and settings remain separate Phase 3 work.

- **Reader header metadata (W-75, 2026-12-22).** Optional tune, meter and scripture follow
  Android's ordering. Sol-fa uses the pinned line codec and the stored show-solfa setting.
  Other reader layouts and controls remain separate work.

- **Reader typography (W-76, 2026-12-22).** Verse and chorus sizes, spacing and compact title
  sizing use Android's reader scale and the stored text and line-height settings. Lyric size is
  independent of the app text scale, as on Android.

- **Reader page tints (W-77, 2026-12-23).** The stored Android reader-background choice supplies
  its page and ink colours, including the Night tint and its accessible contrast. The theme remains
  the default when no tint is selected.

- **Reader neighbouring hymns (W-78, 2026-12-23).** Accessible previous and next controls move
  through existing numbers in the current book, skipping gaps. They replace the reader history
  entry so Back returns to the originating tab. Swipe and the floating dock remain separate work.

- **Reader wake lock (W-79, 2026-12-23).** On supported iOS Home Screen apps, the reader honors
  the saved keep-screen-on setting, releases its screen lock on exit and reacquires it on return.
  Version-ambiguous desktop-style iPad user agents fail closed pending device verification.

- **Reader text settings (W-80, 2026-12-23).** Text size (10–40 sp) and the three Android line
  spacing steps save locally and apply the next time the reader opens. The rest of Settings remains
  separate work.

- **Reader visibility settings (W-81, 2026-12-23).** Show sol-fa and full chorus save locally;
  keep-screen-on is shown only on supported Home Screen devices. Other visibility controls await
  their corresponding screens or reader features.

- **Reader focus mode (W-82, 2026-12-23).** A button or double tap hides reader chrome;
  a persistent Exit button dims after three seconds and wakes on touch. Page swipe and the full
  reader dock remain separate work.

- **Static bundle budget (W-83, 2026-12-23).** The owner raises the combined gzip cap from
  60 KiB to 80 KiB (81,920 bytes). It counts every static JS/CSS chunk and the service worker,
  not just the initial route. The 100 KiB default-font cap is unchanged.

- **Reader auto-scroll (W-84, 2026-12-23).** Local per-hymn timing, delay and reduced-motion
  jumps follow Android; countdown frames use the same capped elapsed time as scrolling. Reader
  navigation remains above the floating controls, with safe-area clearance at the page end.
  Setlist auto-advance awaits the setlist run feature.

- **Reader centered layout (W-85, 2026-12-23).** A stored CENTERED variant centers the header,
  verses and chorus. Centered badges and the remaining layouts are separate work.

- **Minimal Zen numbering (W-86, 2026-12-23).** MINIMAL_ZEN places a small muted verse
  number above each stanza; the rest of this layout and other variants remain separate work.

- **Editorial Drop numbering (W-87, 2026-12-23).** EDITORIAL_DROP places the large verse
  numeral beside the stanza. Its other styling and the remaining layouts are separate work.

- **Spotify Full palette (W-88, 2026-12-23).** The Spotify reader layout uses Android's
  blue gradient, light lyric and metadata colors, and bold lyrics; an explicit reader tint wins.
  Verse badge and chorus styling remain separate work.

- **Stage Pro palette and alignment (W-89, 2026-12-23).** Stage Pro uses Android's dark
  page, light bold lyrics, yellow accent and centered content; an explicit reader tint wins.
  Other layout-specific verse badges and chorus framing remain separate work.

- **Manuscript palette (W-90, 2026-12-23).** Manuscript uses Android's paper, lyric,
  accent, metadata and chorus colors; an explicit reader tint wins. Verse dividers and
  other layout-specific details remain separate work.

- **Manuscript verse dividers (W-91, 2026-12-23).** Manuscript adds Android's 8 dp
  gap and 0.6 dp divider at 22% of the current lyric accent after each verse, including
  on an explicitly tinted page. Other layout-specific details remain separate work.

- **Split-card verse surfaces (W-92, 2026-12-23).** SPLIT_CARDS and APPLE_GLOW use
  Android's verse-card padding and themed surface tokens. On a selected page tint the
  fill is that page composited with 6% lyric ink. Glass effects, cut-corner geometry,
  Apple Glow's gradient and other layout-specific details remain separate work.

- **Apple Glow page (W-93, 2026-12-23).** The Apple Glow canvas uses Android's style
  primary and purple gradient stops with light/dark alphas over the style canvas. An
  explicit reader tint takes precedence. Other layout-specific details remain separate work.

- **Reader badge contrast model (W-94, 2026-12-23).** The reader's badge color helper
  mirrors Android's accent-over-page tint and 4.5:1 ink fallback. Wiring the badge into
  the remaining layouts is separate work.

- **Reader verse badges (W-95, 2026-12-23).** BOOK_PAGE, CENTERED, SPOTIFY_FULL,
  STAGE_PRO and MANUSCRIPT use Android's contrast-aware, theme-shaped verse badge above
  each stanza. Split-card badges and other layout details remain separate work.

- **Split-card verse badges (W-96, 2026-12-23).** SPLIT_CARDS and APPLE_GLOW
  number verses using the same badge shape, with contrast measured on the card fill
  composited over the page. Other layout-specific styling remains separate work.

- **Reader chorus frames (W-97, 2026-12-23).** Non-default reader layouts use the
  theme's chorus border and card width, or a 40% layout-accent border for Spotify,
  Stage and Manuscript. A selected page tint removes the border. Chorus geometry,
  cut-corner shape and folded presentation remain separate work.

- **Reader chorus content (W-98, 2026-12-23).** Non-default layouts put Android's
  repeat symbol in its 42 dp column and place the uppercase chorus label over the
  lyrics, with an accessible fold control in the header. Folded previews and surface
  shape fidelity remain separate work.

- **Folded chorus previews (W-99, 2026-12-23).** Non-default reader layouts show
  Android's repeat mark, first chorus line without repeat marks or terminal punctuation,
  ellipsis and expand chevron. The opened repeat uses the 44 dp fold target and icon.
  Surface shape fidelity remains separate work.

- **Reader wrapped lines (W-100, 2026-12-23).** Wrapped lyric lines use Android’s
  0.6em continuation indent; centered layouts omit it. The default inline-number
  first line remains separate work, as do the other reader-layout details.


- **Reader swipe and dock (W-101, 2026-12-23).** Pointer intent preserves vertical
  scrolling while Android's page-swipe thresholds choose adjacent hymns, with a
  neighbouring preview and explicit navigation buttons. Reader navigation, focus
  and auto-scroll share one safe-area-aware dock; bottom padding keeps lyrics clear.
  Reader services are passed through a typed adapter.


- **Local reader settings (W-102, 2026-12-23).** Default auto-scroll duration and
  delay, reader layout, and page tint are stored locally with Android's existing
  backup keys and defaults. Layout writes retain the other known variant choices.
  Hymn updates remain separate network-gated work.


- **Favourites and collections (W-103, 2026-12-23).** Favourite and collection
  mutations use atomic user-database transactions. Collection members are also
  favourites; removals and collection deletion retain an undo snapshot, including
  the original favourite times and collection sync ID. Missing corpus entries stay
  visible and removable rather than disappearing from Saved.


- **Reading history (W-104, 2026-12-23).** Opening a successfully loaded hymn
  records its book and number locally; each atomic write retains the newest 100.
  Saved groups them using local calendar-day boundaries. Clear can be undone
  without replacing newer views; missing corpus entries stay removable.


- **Setlist editor (W-105, 2026-12-23).** Named setlists and their ordered book-number
  entries are saved locally. Reordering uses Android’s shared order rules; deleting a
  setlist removes its entries in the same transaction. Run and sharing remain separate.


- **Setlist run (W-106, 2026-12-23).** The reader follows the stored ordered
  book-number sequence. Optional auto-advance holds at the end using Android’s
  timing math; a page touch pauses the hold and the next hymn resumes scrolling.


- **Setlist share and import (W-107, 2026-12-23).** Shared JSON uses the Android
  vector-checked codec. File or pasted imports are bounded and saved atomically;
  missing entries remain in the list and are reported. Sharing uses files or a download.

- **Static bundle budget (W-108, 2026-12-23).** The owner raises the combined
  all-chunks JS/CSS gzip cap, including the service worker, from 80 KiB to 100 KiB
  (102,400 bytes); the default font cap remains 100 KiB. The #124 build measured
  81,320 bytes and the incomplete backup work measured 82,387 bytes.

- **Static bundle ceiling (W-114, 2026-12-23).** Replaces the W-108 figure. The owner
  sets 125 KiB (128,000 bytes) gzip for all static JS/CSS chunks, including the service
  worker, as the v1.0 hard ceiling; the default font cap remains 100 KiB. It covers
  About & Licences and Hymn Updates (estimated near 107,000 bytes together) and Phase 5.
  The style-customizer screens (Phase 5 item 8) are the designated v1.1 cut line.

- **Phase 3–4 audit fixes (W-109, 2026-12-23).** Native share cancellation is
  not a failure. Reader auto-advance does not leak into ordinary navigation, iOS
  edge swipes are reserved, and pointer-capture failures are tolerated. Saved undo
  identifies its original collection, setlist banners clear on navigation, and
  Settings respects the bottom safe area.

- **Backup files (W-110, 2026-12-23).** Save takes a single local snapshot and shares
  or downloads it; restore previews counts and applies Android's additive row and
  settings-merge rules in one user-database transaction. Unsafe 64-bit timestamps
  are rejected without changes rather than rounded. Synthetic Android → IndexedDB
  → Android tests exercise every backup row section and all backed-up settings.

- **Local backup reminder (W-111, 2026-12-23).** Saved and Settings show a quiet
  reminder after 30 days with changes. Local metadata stores a fingerprint of the
  last successfully shared or downloaded snapshot, not a second copy of its data;
  a cancelled share does not count as a backup. Changes made while sharing remain
  outstanding. The preference is local to this device. The Hymn data sheet storage
  line remains deferred until its network-isolation gate is reviewed.

- **About static links (W-112, 2026-12-23).** The source audit allows the Android
  source-code and privacy-policy URLs only as exact literal anchor hrefs in the About
  screen. Fetch remains confined to the worker and all other network API bans remain
  unchanged. The links are navigation, not permission for data downloads.

- **Hymn update network isolation (W-113, 2026-12-23).** A single byte-exact
  reviewed transport may request bounded same-origin pack resources, with no
  credentials, redirects or cache and with the production origin enforced. The
  phase gate requires both the transport contract tests and its feature tests.
  Signature, pack and atomic-import checks remain mandatory and unchanged; keys
  and production deployment remain blocked pending separate owner approval.

- **About and licences (W-115, 2026-12-23).** About shows the pinned Android
  version and installed book credits, and opens the selected book in Library.
  The two reviewed links open in a separate tab with `noopener noreferrer`. Apache,
  OFL and the bundled web libraries' MIT texts are included locally for offline reading.

- **Hymn updates stay fail-closed (W-116, 2026-12-23).** The manual sheet reports
  origin-wide storage and checks only on explicit action. The flow requires approved trust
  before any request, verifies the signed manifest before offering a pack, and sends the
  selected bytes through the atomic importer. After an import the app reloads the hymns in
  memory and measures storage again, so screens update without a page reload. There is no
  production trust configuration: release keys and deployment remain separately blocked.

- **Chords view (W-117, 2026-12-23).** The reader's own chords (`userChords`) show
  when they fit the words, else the book's; a line without marks keeps plain spacing
  and a mismatch shows no chords. Layout follows Android (chord 0.72×, bold accent,
  whole words wrap, repeat marks as ×n). The "Chords · key" chip sits under the title
  because this reader has no reading sheet; it and Settings → Show chords write
  `show_chords`. Android does not transpose (Android D-152), so transpose controls are
  not built (decided in W-124).

- **Chord editor (W-118, 2026-12-23).** As Android: every word is a button, the chord
  sheet picks Major/Minor, key, in-key chord, ending, bass or a recent chord, and each
  OK saves `userChords` at once; a hymn with no marks left removes its row. Own chords
  that no longer fit ask before replacing (Android D-201), with Share old chords. The
  Add/Edit chords button sits beside the chord chip (this reader has no reading sheet).

- **Chord files (W-119, 2026-12-23).** As Android: the reader's ⋮ sheet shares the
  shown chords as `<number> <title>.cho` (text/plain) and imports a file of up to
  64 KiB (BOM dropped) only when it fits the words and has chords, with Undo. The file
  picker takes any file, because a `.cho` filter greys files out on iOS.

- **Share-card gate (W-122, 2026-12-23).** Phase 5's "Lyric card repeat marks and pre-rendered
  sharing" check was a placeholder that fails any `lyricCard` file. It is now a gate-owned
  WebKit spec (`tools/audit-share-card.spec.mjs`), run like the search and reader screen gates.

- **Lyric card renderer (W-120, 2026-12-23).** `src/ui/share/` draws Android's
  `LyricCardLayout` numbers, colours and fit loop on a plain canvas. The font stack
  starts with Inter and falls back to the system font until fonts ship; canvas letter
  spacing is skipped before Safari 18. Android at the pin exports no `card-layout.json`,
  so its JVM layout tests are ported to Vitest instead of vector parity.

- **Lyric card sheet (W-121, 2026-12-23).** As Android: the reader's ⋮ sheet opens a
  "Lyric card" sheet (colour, verse or chorus, size, Share image); colour and size persist
  under `lyric_card_style`/`lyric_card_aspect`. The PNG is drawn before the tap because
  iOS only shares files inside a user activation, and the preview is that `<img>`, so touch
  and hold saves it. When `navigator.canShare` rejects files, Share downloads it instead.

- **Themes and styles (W-123, 2026-12-23).** The stored `ui_style` and `theme` are drawn at
  start and again as soon as a backup is restored, and mirrored to localStorage for the next
  first paint. Android has no theme picker and its themes leave the tokens unchanged (DYNAMIC
  draws as SYSTEM), so none is added; the hero tokens are not yet used by any screen. The
  contrast test holds every case to WCAG AA except three of Android's own large hero colours,
  pinned at 2.49–2.99:1 against 3:1: Bento Vibrant hero title and subtitle, and Soft Clay hero
  subtitle. No other threshold is relaxed.

- **Transpose dropped from v1.0 (W-124, 2026-12-23).** Owner decision: Android has no
  transpose (Android D-152) and Android is the source of truth (W-4), so v1.0 ships chords
  without it. It returns only after Android adds it.

- **Style Customizer moves to v1.1 (W-125, 2026-12-23).** Owner decision under the plan's cut
  line: Phase 5 item 8 (23 option sets) is not started in v1.0. Its settings already exist
  and backups keep them.

- **Theme screen (W-126, 2026-12-23).** As Android's `UiStyleStudioScreen`: Settings →
  Appearance → Theme opens `/settings/ui-style-studio`, two columns of 20 preview cards drawn
  by each style's CSS (`data-preview`). A pick follows `selectPresetStyle`: a new style
  resets the customizations that do not carry across styles and offers Undo, and DYNAMIC
  becomes SYSTEM. Labels and subtitles are Android's `UiStyle` names, kept in
  `strings/web.xml`. Unlike Android's snackbar, Undo stays until the reader leaves, as the
  other web Undo bars do. "Customize theme" waits for the style customizer (W-125).

- **Gate for fonts on demand (W-127, 2026-12-23).** Phase 5 item 9 needs a second network file.
  `tools/audit-source.mjs` allows `src/data/fontFiles.ts` only as the exact source in
  `tools/font-network-contract.mjs` (same-origin `/fonts/*.woff2`, no credentials or redirects,
  WOFF2 bytes only, at most 1 MiB, kept in the `fonts-v1` cache), and the worker contract fails
  an update that drops that cache. The service worker itself does not change.


- **Fonts on demand (W-128, 2026-12-24).** Owner decision (option A): the planned
  `tools/build-fonts.py` is replaced by `tools/build-fonts.mjs`, run by the app build with the
  locked devDependency `subset-font`, so CI needs no Python step. It writes WOFF2 subsets of
  Android's pinned TTFs (Latin, Thadou letters, ♭ ♯, sol-fa marks) to `.upstream/fonts/`;
  nothing is committed and nothing is added to the app bundle. Inter's four weights are hashed
  into `assets/` and precached; the other 19 presets are served from `/fonts/`, fetched by the
  W-127 transport when chosen and applied once all four weights are in. As Android, the choice
  sets the whole app's font and old names (SANS, SERIF, SYSTEM_SANS) still read. A choice is
  saved only after its download succeeds; offline without a cached copy, Inter stands in.
  Unlike Android, the Font list does not draw each name in its own face, which would download
  all 20 families.

- **Icon packs move to v1.1 (W-129, 2026-12-24).** Owner decision: Phase 5 item 10 is not built
  in v1.0. Its picker lives in the deferred Style Customizer (W-125) and the shell ceiling has
  little room left. The `iconPack` override is still kept by backups.

- **Preview deploy (W-130, 2026-12-24).** `preview.yml`, run by hand in the `preview` environment,
  builds the app, seals Android's synthetic fixture with a throw-away key into `dist/pack/` and
  deploys to the Pages `preview` branch (`preview.kuki-labu.pages.dev`), refusing if that is the
  production branch. The app cannot download there (no trust config; the origin guard), so
  `tools/preview-stage.mjs` adds a preview-only script that installs the same opened fixture into
  the browser, as the browser tests do. `robots.txt` and `_headers` (noindex) are written only into
  the preview's `dist/`; without a `404.html`, Pages serves deep links as `index.html`.

- **Static bundle ceiling for design parity (W-131, 2026-12-24).** Replaces the W-114 figure.
  The owner approves 145 KiB (148,480 bytes) gzip for all static JS/CSS chunks, including the
  service worker, as the v1.0 hard ceiling, for the Phase 5 exit review: the side-by-side design
  parity makeover with the Android APK (glass surfaces, floating tab bar, Settings rows and
  sheets, the reader dock and Reading sheet). `main` measured 125,811 bytes before it. The
  default font cap stays 100 KiB (102,400 bytes; Inter measured 94,352 bytes). Only this
  change touches `tools/check-budgets.mjs`; a design PR that goes over the ceiling stops unmerged.
- **Glass surface: Android's canvas, cards and dock in CSS (W-132, 2026-12-24).** The design
  parity makeover draws Android's `AmbientStyleBackdrop` as one generated `--kl-backdrop` per style
  (radial gradients sized in `vw`, as Android sizes orbs by the width) behind every screen, and its
  `applyGlassOrStyleSurface` as two global classes: `.panel` (the card fill, rim and shadow) and
  `.glass` (the same plus `-webkit-backdrop-filter`/`backdrop-filter` on glass styles). Blur goes
  only where content scrolls beneath a surface (tab dock, book bar, search field, Continue card):
  a backdrop filter on a list hundreds of rows tall would make a layer taller than a phone can
  composite, and over the smooth canvas it looks the same. The tab dock floats over the tab
  screens, which end with `--kl-dock-room`; flat-dock styles keep a full-width bar. Shapes
  (track, segment, field, FAB, dock) come from Android's shape table; chamfered shapes are drawn
  as near-square corners. Theme CSS grows by about 1.6 KB gzip.
- **Settings and Saved: Android's rows, sheets and tabs (W-133, 2026-12-24).** Settings becomes
  Android's grouped list: uppercase group labels, glass cards of rows with a tinted icon, the
  current value and a chevron. Text & spacing, Auto-scroll, Show & hide and Look move into bottom
  sheets, so the screen has no bare checkbox, range or file input; each on/off choice is a native
  checkbox styled as a switch with `role="switch"`, so VoiceOver reads it as Android's AppSwitch.
  Restore keeps a real file input inside its row, as iOS opens Files only from one. The segmented
  rows, switches and the Look picker are shared components so the reader's sheet (PR C) reuses
  them. Saved gets Android's three tabs as a `tablist`; History and Setlists lose their own back
  headers. Collection names are typed in a sheet instead of an inline field. Android's Reset row
  is left out: resetting every store needs the data layer, which this makeover does not touch.
- **Reader: Android's top bar, dock and Aa reading sheet (W-134, 2026-12-24).** The reader drops
  the pushed screen's title bar for Android's floating round buttons (←, Aa, ⋮) over the page,
  with a short fade of the page colour under them so scrolled lyrics never sit behind the
  buttons. Add and Edit chords move from the page into the Aa sheet; the Chords chip stays. The
  Aa sheet gathers text size, spacing, the Show chips, this hymn's auto-scroll time and the look
  (layout, theme, background) and writes through the same adapters as Settings, so the two never
  disagree. A theme picked there resets layout customizations exactly as on the Theme screen and
  offers Undo. Page colours now set `--reader-*` variables read only by the page, its bar and
  its dock (`.paged`) instead of overriding the theme's `--kl-*`, so sheets opened over a Night
  page keep readable colours. Android's collapsed scroll pill and its Lyrics header/verse/chorus
  pickers are not ported yet; the layout cards stand in for them.
- **Static bundle ceiling for full Android parity (W-135, 2026-12-24).** Replaces the W-131
  figure. The owner approves 175 KiB (179,200 bytes) gzip for all static JS/CSS chunks, including
  the service worker, as the v1.0 hard ceiling, to make room for the work W-136 brings back into
  v1.0. `main` measured 139,695 bytes after the design parity makeover (e81340f). The default font
  cap stays 100 KiB (102,400 bytes; Inter measured 94,352 bytes). Only this change touches
  `tools/check-budgets.mjs`; a feature PR that goes over the ceiling stops unmerged.
- **Full Android parity in v1.0 (W-136, 2026-12-24).** Owner decision (option A), replacing W-125
  and W-129: Phase 5 item 8 (the Style Customizer, all 23 option sets, from Settings → Appearance
  → Customize theme and the Theme screen) and item 10 (icon packs, picked in the customizer and
  kept in the existing `iconPack` setting and backups) ship in v1.0. With them come Android's
  horizontal paging (swipe between books in Library and Search, and between the Saved tabs) and
  the reader ⋮ actions the web still lacks (share text, copy lyrics, add to setlist, add to
  collection). They land as three feature PRs after this gate change, each under the W-135 ceiling.
- **Swipe paging and the reader ⋮ actions (W-137, 2026-12-24).** The first W-136 PR. Library
  books, Search book filters and the Saved tabs page with a sideways drag through one attachment
  (`src/ui/components/pager.ts`) that reuses the reader's `PageSwipe` follow-and-settle rules,
  sets `touch-action: pan-y`, ignores drags from controls and the 28 px left edge and skips the
  glide with reduced motion. Hymn rows are the page, so a drag that starts on one still turns it
  and its click is swallowed; rows are `draggable="false"` so a desktop link drag never steals the
  gesture. The ⋮ sheet follows Android's `MoreSheet`, `AddToSetlistSheet` and
  `AddToCollectionSheet`; the web adds a fallback (no share sheet → copy) and two strings for a
  refused share or copy (`web_share_text_failed`, `web_copy_failed`). Android's long-press tip is
  omitted until a verse long-press exists.
- **Style Customizer (W-138, 2026-12-24).** The second W-136 PR. Settings → Appearance →
  Customize theme and the Theme screen open `/settings/style-customizer`, Android's
  `StyleCustomizerScreen`: four tabs that page with the W-137 attachment, Android's cards and
  option tiles with its labels (kept in `strings/web.xml`) and its conditions for which cards show.
  The screen is drawn in the draft look; Apply is the only save (`ui_variant_overrides`, deleted when
  nothing is customized), Back with unapplied picks asks first, and Reset keeps the reading choices
  (`readerChoicesOnly`). Unlike Android, Reset offers Undo, as the Theme screen does (W-126).
  The look is Android's `UiVariantResolver` ported to `src/theme/variants.ts` (accessible accent in
  Oklab, card architectures with readable mesh, 3:1 borders, corners, blur, number badges and
  docks) and drawn by `src/theme/customLook.ts` as the style rule's own declarations, set inline on
  `<html>` so every screen follows at once; list layout and slider look are `data-list` and
  `data-slider`. The declarations are mirrored to localStorage (`kl.look_custom`) and drawn by the
  boot script before first paint; IndexedDB stays the truth and a restored backup redraws them. The
  20 styles' specs reach the app as `virtual:kl-specs`, a build-time module generated from the same
  tokens as `virtual:kl-themes.css` (fields the web never draws are left out). Both come from the
  themes plugin in `vite.themes.ts`, which `vitest.config.ts` loads on its own so unit tests never
  import the font builder (`subset-font`). The icon pack choice is saved here and drawn by the icon
  packs PR. The shell grows from 144,261 to 166,461 bytes gzip (of 179,200; W-135).
- **Icon packs (W-139, 2026-12-24).** The third W-136 PR, Phase 5 item 10. Android's six packs
  (`AppIcons.kt`: Music Studio, Minimal Line, Bold Compass, Tech Grid, Sacred Hymn, Vinyl Pop) are
  picked on the Customizer's Icons tab and saved as the existing `iconPack` override, so backups
  keep them unchanged. As Android's `LocalAppIcons`, a pack swaps only the four tab icons (the
  filled twin on the open tab), the Search field's icon and the favourite (outlined, filled once
  saved) and shares every other icon; the Customizer's tiles and its dock sample draw the draft
  pack. The other five packs' 41 Material Symbols paths are copied inline from Android's
  `Symbols.kt` (`src/theme/iconPacks.ts`) instead of the SVG sprite DESIGN.md planned: iOS 15's
  WebKit loads `<use href="sprite.svg#…">` around the service worker (WebKit bug 194948, fixed in
  Safari 16), so a sprite would go blank offline on the iOS 15.4 floor, and the source audit
  allows no fetch or dynamic import outside its listed files. Android's filled twins of the
  search-style icons are the same path and stay so; its `autoMirror` (right-to-left only) is not
  needed. The pack rides in the first-paint mirror (`kl.look_custom`) so a reload draws it before
  IndexedDB answers. The shell grows from 166,461 to 171,530 bytes gzip (of 179,200; W-135).
- **Aa sheet lyrics pickers and audit fixes (W-140, 2026-12-24).** W-134 left Android's lyrics
  header, verse and chorus pickers out of the Aa sheet's Look; they are ported now
  (`ReaderSheets.kt`, `LyricsHeaderPicker.kt`, `VerseChorusPickers.kt`). Each is a row of three
  sketch cards (`LyricsSketch.svelte`, a decorative drawing of the page top, two verses or a chorus
  between verses on a pale page) in the Customizer's choice tile, with Android's names and captions.
  The verse and chorus rows show only on the default layout, as Android's `showVerseChorusStyles`.
  The web keeps its layout cards first, so the pickers sit after them and before the themes: a
  layout change shows or hides rows below the card just tapped, never above it. A pick saves only
  its own override over the stored ones (`patchLook`) and redraws the page behind the sheet; the
  Customizer's Lyrics tab draws the same sketches, as Android's does. Audit fixes in the same
  change: the Customizer's draft and samples always draw their whole look (`customCss(…, true)`),
  so Reset previews the style itself rather than inheriting `<html>`'s saved choices, and a
  non-pill dock resets the dock blur and shadow; the Add to setlist/collection sheet opens its
  name field by itself only once the lists have loaded and none exist; the boot script and
  `applyCustomLook` skip a missing list, slider or malformed declaration; History and Setlists
  drop the deprecated `{@const}` tag (svelte-check and the build now warn about nothing). The shell
  grows from 171,530 to 173,396 bytes gzip (of 179,200; W-135).
- **Web channel pin (W-141, 2026-12-24).** The pin moves from `757b3b5` to `73f9be1` (Kuki-Labu
  #301, Android D-210): `publish_pack.py --channel web` (key id `web-1`, tag `data-v<N>`, settled
  books only, a web `minAppVersionCode` without Android's D-198 floor) and the web signing public
  key, vendored as `upstream/keys/web-signing.pub`. Only the fetched `tool` tree and that key
  change; strings, vectors, fonts and the icon are byte-identical, so no port changes. The
  private half and the `web-1` pack key live only in this repo's `web` environment (docs/DATA.md
  §7). Android version stays 1.0.3.
- **Customizer Back guard (W-142, 2026-12-26).** Browser and Android Back left the Customizer
  without the discard question its own back button asks (W-138), so a draft was lost silently. The
  router now lets a screen hold Back while it has work to lose, as Android's `BackHandler`: the
  popped entry is pushed back with its own state and path, and the Customizer opens its discard
  sheet. Keep editing keeps the draft; Discard releases the hold before stepping back, so it leaves
  once and never traps history. Other screens are unchanged.
- **Hymn transport idle timeout (W-143, 2026-12-26).** The reviewed transport (W-113) now aborts a
  request through an AbortController when the response headers or any next chunk take longer than 30
  seconds; the limit restarts for every chunk, so slow but moving downloads still finish. The read
  rejects cleanly, which releases the manual update flow for another try while its busy guard still
  refuses a duplicate request in the meantime. The byte-exact contract and its synthetic tests
  (stalled fetch, stalled mid-stream read, no timer left behind) change together; signature and pack
  checks are unchanged.
- **Empty Library card (W-144, 2026-12-26).** With no books the Library list drew a bare paragraph
  and button flush with the top edge, under the iOS status bar, and the title broke as a lone
  "yet.". It is now Android's EmptyStateCard drawn like the Saved empty card: a `.panel` (W-132, no
  `.glass` blur) at `calc(env(safe-area-inset-top) + 16px)` with a 64 px accent-soft badge
  (`libraryMusic`), a 19 px title capped at 13em so its last line never holds one word, the status
  line, then a 48 px primary pill. A busy or unavailable download no longer fades the pill to 60 %
  opacity (as low as 2.5:1); it draws the inactive pill tokens instead. Measured in all 20 styles at
  320 and 375 px: title, button, status and error text are 4.5:1 or better in idle, busy, error and
  unavailable, nothing overflows, and the button is 48 px tall. No new strings or assets.
- **Update ready placement (W-145, 2026-12-26).** The prompt (W-61) sat 80 px over the safe area on
  every screen: on the Library it covered the # button, in the reader the dock. On the Library with
  books it now sits at `calc(env(safe-area-inset-bottom) + 152px)`, 12 px above # (84 + 56 + 12),
  and the list gains 70 px of bottom room while an update waits so its last row scrolls clear. In
  the reader App no longer draws it; the dock's note column (AutoScroll) shows it as its first row,
  8 px above the dock, so it hides with the dock in Focus mode and comes back when Focus mode ends.
  Other screens keep the old place above the tab bar. e2e/update-prompt.spec.ts measures 0 px²
  overlap with #, the tab bar, the dock and the top buttons at 320 and 375 px. Sheets and the chord
  editor open their `<dialog>` only when it is not open yet (showModal inside try) and close it only
  when open; a pushed screen takes no taps while it slides out (`pointer-events: none` from
  `onoutrostart`), and `onintrostart` clears that flag, so an outro interrupted by a return to the
  screen never leaves it untappable. For iOS 15.4.
- **Shared layout sketch; no Settings Look row (W-146, 2026-12-26).** The Aa sheet's mini pages for
  the ten reader layouts move from LookPicker into `LayoutSketch.svelte`, and Customize theme ›
  Lyrics › Lyrics page layout draws them in its two-column tiles under each title and subtitle, so
  both places show the same page. The sketch has five forms shared by the ten layouts (left on the
  accent tint, centred on the tint, left on dark, centred on dark, and paper); it does not draw ten
  distinct pages. The Book page and Manuscript paper is now `rgba(252, 223, 104, 0.37)` over the
  tile: #fef3c7 on a white tile, a muted gold on a dark style's tile instead of a bright cream block.
  LookPicker stays in the reader's Aa sheet with all six page colours. The web-only Look row and
  its sheet leave Settings (Android has none); e2e settings-text and studio now pick the layout and
  colour in the Aa sheet. No new strings.
- **Chrome in rem under one app scale (W-147, 2026-12-26).** `base.css` sets `html { --kl-app-scale:
  1; font-size: calc(16px * var(--kl-app-scale, 1)); }` and every chrome `font-size` in screens and
  components moves from px to rem (N px → N/16 rem; text inputs use `max(16px, 1rem)` so iOS Safari
  never zooms on focus; `var(--tbn, 22px)` → `var(--tbn, 1.375rem)`). Scaling is linear, with no
  minimum size. Lyrics stay in px on purpose: verse and chorus `var(--reader-size)`, the CLASSIC
  hymn number clamp and the h1 `min(42px, reader-size × 1.3)`, and the Settings preview's inline
  size, so the reader's own size control is the only thing that moves lyrics. The book bar measures
  its labels at the buttons' computed font size (not a fixed 14 px) and measures again when the
  root's inline style (the app scale) changes. At scale 1 nothing changes: screenshots of Library,
  Search, Saved, Settings and Reader in four styles at 320 and 375 px match the previous build pixel
  for pixel (beyond the run-to-run noise two captures of the same build also show). iOS 15.4
  supports rem, calc and custom properties in `font-size`.
- **App text size (W-148, 2026-12-27).** Settings › Reading gains Android's App text size row
  and sheet with its five steps (80, 90, 100, 115, 130 %; `APP_TEXT_SCALES`). IndexedDB's settings
  key `app_text_scale_percent` is the truth (any other value reads as 100, `appTextScaleFromStored`),
  so it rides in backups and `applyBackup` draws it again. `applyTextScale` sets `--kl-app-scale`
  inline on `<html>` (100 % removes it) and mirrors it to localStorage `kl.app_text_scale`; the
  index.html boot script accepts only the four non-default steps, so the first paint already uses
  the size, and `mirroredTextScale()` gives Settings the same value before IndexedDB answers.
  `applyCustomLook` keeps the property when it clears inline declarations. Because chrome is in rem
  (W-147) the scale is linear; lyrics stay in px under the reader's own size. The sheet's tiles draw
  "Aa" at fixed px per step so each shows its own size; one change at a time (busy guard), a failure
  shows the usual error line. e2e `app-text-size` checks first paint, persistence across reload and
  no horizontal overflow at 80/100/130 % on 320 and 375 px.
