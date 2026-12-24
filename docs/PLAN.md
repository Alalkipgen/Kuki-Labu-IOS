# Kuki Labu for iPhone: Final Plan v4 (separate repository)

| | |
|---|---|
| **Status** | Final plan for this repo. Owner decisions recorded: public web edition (W-2) and the permanent origin `kuki-labu.pages.dev` (W-3). iOS floor (OD-4) decided: 15.4 (W-15). Drive sync (OD-5) is out of scope for v1 (W-17). Still open: where the link is shared (OD-7). |
| **Upstream** | `Alalkipgen/Kuki-Labu` pinned at `73f9be1` = Android **1.0.3** plus shared vectors, the web-edition decision (data schema 2) and the web channel in publish-pack (D-210, W-141). |
| **Replaces** | Final Plan v3 (monorepo, 2026-12-22) and the owner's "iOS PWA Final Plan V2". |
| **Date** | 2026-12-22 |
| **Reference docs** | docs/UPSTREAM.md (Android as source of truth), docs/ARCHITECTURE.md, docs/DESIGN.md, docs/DATA.md, docs/DECISIONS.md. This plan says **what to build, in which order**; those docs say **how it works**. |

---

## 0. What changed

### 0.1 From v3 (monorepo) to v4 (separate repository)

| Topic | v3 | v4 |
|---|---|---|
| Where the code lives | `web/` inside Kuki-Labu | this repo, `Alalkipgen/Kuki-Labu-IOS` (separate repository, W-1) |
| Shared vectors | `shared/test-vectors/` read by JUnit and vitest in one repo | Android generates `fixtures/test-vectors/` from Kotlin; this repo vendors them at a pinned commit (upstream pin, W-5) |
| Source of truth | implied | stated: Android owns domain behaviour, design, backup format, strings and vectors (W-4) |
| Strings | `tool/gen_web_strings.py` in Kuki-Labu | `tools/gen-strings.mjs` here, from the vendored `strings.xml` + `strings/web.xml` (W-13) |
| Data tools | called from the same checkout | fetched from Kuki-Labu at the pinned commit; only the deploy runs them on real data |
| Fixture corpus | in the same repo | fetched into gitignored `.upstream/`, never committed (no hymn text here, W-6) |
| Dev pack key | `dev-1` from `tool/keys/` | none: fixture builds seal with a throw-away key (W-6) |
| Secrets | Kuki-Labu `web` environment | this repo's `web` environment (W-7) |
| Origin | own domain recommended | `kuki-labu.pages.dev`, free (W-3); no edge rate limit possible |
| Releases | `web-v*` tags beside APK tags | `v*` tags in this repo; About names the Android version it matches |
| Changelog | `web/CHANGELOG.md` | `CHANGELOG.md` here |
| Naming | IDs (D-n) in text | feature name first, `W-n` here, "Android D-n" for Android (W-9) |

### 0.2 Corrections to v2 that stay in force

| # | v2 said | The code says | So |
|---|---|---|---|
| 1 | Public PWA under a rights gate | The first companion PWA was discontinued for rights reasons (Android D-37) | The owner decided a public web edition (W-2) |
| 2 | Plain gzip JSON pack on a public URL | No build ever ships a plain pack; every pack carries the owner's notice | Sealed KLP2 with key id `web-1` (W-7) |
| 3 | A separate web pack pipeline beside Kuki-Labu-hymns | A second pipeline drifts; GitHub release downloads send no CORS headers | Android's tools, a `web` channel, served from the app's origin |
| 4 | A new backup model with IDs | Android's file: `app`, `format` 1/2, `createdAt`, favourites, history, setlists, chords, settings, collections; no IDs | Backup is byte-equal to Android's (docs/DATA.md §6) |
| 5 | Search tiers "title prefix / contains / first line / lyric" | Normalized query ≥ 3 chars, trigram phrase then loosening; tiers number 0, title 1, first line 2, lyric 3, writer 4, no-space 5; then bm25 | Exact pipeline (docs/ARCHITECTURE.md §7) |
| 6 | Normalize strips outside `[\p{L}\p{N}'\s]` | Java semantics per UTF-16 unit (Nd only; Java whitespace; ASCII `\s` collapse) | Exact port with vectors |
| 7 | Setlist share is plain text | JSON `{name, entries:[{book, number}]}`, 64 KiB, 500 entries, 100-char name | Port `SetlistShare` |
| 8 | Share text ends with "— Kuki Labu" | It does not | Port `ShareText` exactly |
| 9 | A silent hymn-update check every 24 h | The reader starts every check (Android D-172) | Hymn updates by hand (W-11) |
| 10 | Host + mirror as one | Storage is per origin | One permanent origin (W-3); a mirror is a separate install |
| 11 | Feature list | Missing: collections, per-hymn auto-scroll times, setlist auto-advance, merges on restore, Licences, 9 themes, 8 card styles, 23 customizer option sets, number-jump "HB 145", search groups, focus mode | Appendix A and docs/DESIGN.md |
| 12 | "2 fonts ≈ 100–150 KB" | Inter 96 KB, Lora 193 KB, Merriweather 866 KB, all 80 files 2.83 MB (WOFF2) | Precache Inter only; others when chosen |
| 13 | Pack 513 KB → 115 KB | That was the fixture; the real pack is 769 KB JSON, 201 KB gzip | Budgets in §7 |
| 14 | `aria-label` on the line | VoiceOver often ignores it there | Visually hidden text with Android's strings |
| 15 | `toBlob` then `navigator.share` | Async work loses the tap's activation | Render before the tap |
| 16 | iOS floor implicit | "Old phones" is a design principle | OD-4 decided: 15.4 (W-15) |
| 17 | 5–7 weeks | One task per PR of about 400 lines | 10–14 weeks (§5) |

---

## 1. Goal, scope and success criteria

**Goal.** Kuki Labu on iPhone and iPad without the App Store: open `kuki-labu.pages.dev` once, add
it to the Home Screen, download the hymns once, then read, search and use every feature in airplane
mode. It looks and behaves like the Android app, and a backup file moves favourites, setlists,
chords and settings between the two.

**In v1:** library, number-jump, reader (all looks and settings), repeat marks, search, favourites
with collections, history, setlists with run mode, chords (view, editor, `.cho` files),
sol-fa, share text, share card, auto-scroll, keep-awake (iOS 18.4+), backup and restore, backup
reminder, hymn updates by hand, install guide, About and Licences.

**Not in v1:** Drive sync (OD-5), push notifications, app icon choice, haptics, the APK updater.

**Launch gate:**
1. The device QA matrix (§6) passes on the floor device (OD-4) and a current iPhone.
2. Offline cold start after a force-quit and a reboot shows the Library in under 1.5 s on the floor
   device.
3. Golden search: the fixture set gives Android's exact top-3; the real set (private CI) reaches at
   least 90 % top-3 and no less than Android.
4. A backup round trip Android → iPhone → Android loses nothing.
5. The budgets in §7 hold.
6. No hymn text, key or secret in this repo, its logs, artifacts, issues or PRs.
7. The pin is at or after the newest Android release in the watched paths.

---

## 2. Owner decisions

| ID | Question | Status |
|---|---|---|
| **Web edition (OD-1)** | Publish the books on the web? | **Decided: public (option A) → W-2.** Option B stays ready: if the publisher objects, the pack key is wrapped with `AES-KW(PBKDF2-SHA256(code, salt, ≥ 600 000), packKey)`; the app asks for a shared code once and keeps a non-extractable `CryptoKey` in IndexedDB. No new pack format. |
| **Origin (OD-2)** | The permanent address | **Decided: `kuki-labu.pages.dev` → W-3.** |
| **Hymn data (OD-3)** | Where the web pack comes from | **Resolved by W-7:** a `web` channel from Kuki-Labu-Data with Android's tools. |
| **Keys (OD-6)** | Web pack and signing keys | **Resolved by W-7:** `web-1` and a web signing key in the `web` environment; the owner approves each deploy. |
| **iOS floor (OD-4)** | Lowest iOS supported | **Decided: 15.4 (W-15).** Costs: fflate for gzip, no `color-mix()` (already avoided), no OffscreenCanvas, a fixed-root scroll fallback. Keep-awake needs 18.4 and is hidden below. Real-device testing remains required. |
| **Drive sync (OD-5)** | Sync with Google on iPhone | **Decided: out of scope for v1 (W-17).** Ship with the backup file; a later sync feature needs a new owner decision. |
| **Sharing the link (OD-7)** | Where readers get the link | **Open.** Recommended: an "iPhone" button on the website's Download section and church groups, only after launch. |

---

## 3. iOS and hosting facts this plan depends on

| Fact | Source | Consequence |
|---|---|---|
| A Home Screen web app has its own storage, apart from Safari; since iOS 17.2 only cookies are copied when it is added | WebKit; OpenPWA (2026-10) | The pack downloads inside the installed app, never in a tab |
| On iOS 26 every site added to the Home Screen opens as a web app by default; since 16.4 other browsers can add to the Home Screen too | WebKit, Safari 26.0 (2025-09) | The install guide covers Safari, Chrome and Edge; only in-app browsers are stopped |
| Origin quota up to 60 % of disk; eviction under pressure or by inactivity; `navigator.storage.persist()` from Safari 17, granted by heuristics such as Home Screen use | WebKit, storage policy (2023-08) | Ask for `persist()`; backup reminder; recovery paths |
| Screen Wake Lock does nothing in Home Screen apps before iOS 18.4 | MDN compatibility data, OpenPWA | Keep-awake hidden below 18.4 |
| Sign-in popups and redirects in standalone mode are unreliable | developer reports | A future Drive sync feature would need its own evaluation |
| GitHub release downloads send no CORS headers | tested 2026-12-22 | The pack is served from the app's origin |
| No Vibration API, no install prompt event on iOS | platform | No haptics; the install guide is manual |
| `DecompressionStream` from 16.4, `color-mix()` from 16.2, 2D OffscreenCanvas from 16.4, `navigator.share({files})` from 15 | WebKit release notes | Fallbacks if the floor is 15.4 |
| Cloudflare Pages: `_headers` and `_redirects` files; free plan 20 000 files per site; a project's `pages.dev` name is its own origin; preview deployments get other subdomains | Cloudflare Pages docs | Headers and routing without a server; previews never share production storage |
| No custom firewall or rate-limit rules on a `pages.dev` origin | Cloudflare (rules need an own zone) | No rate limit on `/pack/` (W-3) |
| Cloudflare now points new projects to Workers static assets; Pages still runs | Cloudflare docs | Risk §8: if Pages ever closes, moving origins needs backup and restore |

---

## 4. Two repositories

Android is the source of truth (W-4); this repo follows a pinned Android commit (W-5). Full rules:
docs/UPSTREAM.md. The Android side needs these PRs, done under Kuki-Labu's own rules:

| Upstream PR (feature first) | Phase | Needed for |
|---|---|---|
| Web edition record: an Android decision naming the public web edition and the web channel | 0 | rights record beside the data |
| Shared test vectors, part 1: `fixtures/test-vectors/` + `SharedVectorsTest` (check/update) + README; `normalize.json`, `repeat-marks.json` | 0 | Phase 1 start |
| Web channel in publish-pack: `--channel web`, key id `web-1`, `tool/keys/web-signing.pub`, web `minAppVersionCode`, tests (landed: Kuki-Labu #301, D-210) | 0 | Phase 2 deploy |
| Shared test vectors, part 2: search, number-jump, chords, backup, setlists, share text, reader and library helpers, ui-variants, manifest policy | 1 | the domain port |
| Theme tokens export: `theme-tokens.json` | 2 | Phase 3 UI |
| Lyric card layout vector: `card-layout.json` | 4 | Phase 5 share card |
| Font subset check: Merriweather to the app's glyph set | 4 | Phase 5 fonts |
| Real-data checks in Kuki-Labu-Data CI: web golden search; no-hymn-text scan of vectors and this repo | 3 | launch gate 3 and 6 |
| Website: privacy section and the "iPhone" button (OD-7) | 6 | launch |

---

## 5. Roadmap

Each line is one PR here (about 400 lines), named by feature. "Upstream" lines are Kuki-Labu PRs. After each phase,
run `node tools/audit-pwa.mjs --phase <N>`; the next phase is blocked until it exits 0 (W-18).

### Phase 0: setup, decisions and spikes (1 week, 4 PRs + 3 upstream)

**Owner (before real-data production deployment; deferred under W-16):**
- Reserve or reconfirm Cloudflare Pages project **`kuki-labu`** (Direct Upload) for
  `kuki-labu.pages.dev`. If the name is unavailable, a different origin needs an owner decision.
- Turn on 2FA on the Cloudflare and GitHub accounts; create a Pages-only API token.
- Create environments `web` (required reviewer: the owner; branch `main` only) and `preview`.
- Generate the `web-1` pack key and ECDSA P-256 signing key pair on the owner's computer. Private
  parts go to `web` secrets; only the public signing key goes to the upstream web-channel PR.
- Add a read-only deploy key for this repo on Kuki-Labu-Data → `DATA_DEPLOY_KEY`.
- iOS floor (OD-4): **15.4 decided** (W-15); real-device verification is still required.

Fixture development, tests and preview checks do not wait for production keys, the web signing
public key or confirmation of the production origin. Fixture builds use throw-away keys only (W-16).

**This repo:**
1. `upstream-sync`: `upstream.lock.json` initially at `d108c13`, now at `73f9be1`, `tools/upstream-sync.mjs` (`--to`, `--check`,
   fetch), `.gitignore` for `.upstream/`, a first `ci.yml` job that checks the hashes.
2. `search` spike: a throw-away bm25 scorer over the fixture in `spikes/` (not shipped), run in CI
   against the fixture golden set. Result: parity, or a decision for sqlite-wasm.
3. Floor-device spike: a synthetic fixture page imports in one IndexedDB transaction, gunzips with
   fflate and prepares an image before sharing. Run the build and Playwright WebKit tests in the
   Phase 0 audit; actual iOS 15.4, 17 and 18.4+ device tests remain pre-launch (W-19).
   The test-only preview and pending real-device matrix are in `docs/FLOOR-DEVICE-SPIKE.md`.
4. `install-guide` copy and pictures: the steps for Safari, Chrome and Edge on iOS 15–26 (docs only).

**Upstream:** web edition record; shared test vectors part 1. The web channel in publish-pack and its
public key are deferred until pre-launch (W-16).

**Exit:** iOS floor decided; shared vectors pinned and tested; fixture search and desktop WebKit
floor spike pass; phase audit exits 0. Actual iPhone results are a Phase 6 pre-launch gate (W-19).
Origin, production keys and environments are also pre-launch gates rather than Phase 0 gates (W-16).
Unicode runtime differences remain documented upstream and do not block Phases 0–5 (W-20).

### Phase 1: scaffold and domain port (2 weeks, 13 PRs + 1 upstream)

1. `scaffold`: Vite, Svelte 5, TypeScript, the layer lint, vitest, `npm run check`, budgets script,
   `ci.yml` check job.
2. `strings`: `tools/gen-strings.mjs`, `strings/web.xml`, the Android-only exclude list, plurals.
3. `models`: hymn, user, settings (23 backed-up keys with Android defaults), backup types.
4. `normalize` with its vectors.
5. `number-jump` with `BookOrder`, `BookShortName`, `BarLabels`.
6. `search`: rank and fixture-checked phrase index are in place; no-space, snippet, groups and did-you-mean remain; `search.json`
   vectors; the fixture golden set in the `compat` job. Search scoring uses a finite fallback for a zero average trigram count.
7. `repeat-marks`.
8. `chords`: ChordPro, chord sheet, chord palette.
9. `backup`: encode, parse, counts, settings restore.
10. `setlists`: order, run, share; `share-card` text (`ShareText`).
11. Reader and library helpers: auto-scroll maths, page swipe, reading format, sol-fa line, title
    case, daily hymn, history days, recent searches, entry rows.
12. `style-customizer` settings codec (`VariantCodec`, saved custom themes).
13. `hymn-updates` policy: `hymnDataManifest.ts`.

**Upstream:** shared test vectors part 2.

**Exit:** every vector passes; the pin is at the Android commit that has all vectors.

### Phase 2: data and offline shell (1.5–2 weeks, 8 PRs + 1 upstream)

1. IndexedDB wrapper and the two schemas, tested on `fake-indexeddb`.
2. `sealed-pack`: the KLP2 opener, `tools/seal.mjs`, the `compat` job with `PackSeal.java` both ways.
3. Manifest signature (DER → P1363) and policy wiring.
4. Importer: verify, build the index, one transaction; boot loading.
5. Fixture pack build with the throw-away key.
6. `offline-shell`: the service worker (precache, update prompt, never the pack) and its
   registration.
7. Environment detection, `origin-guard`, `storage-persistence`.
8. `web-channel` deploy: `deploy.yml` (real path, gated by the `web` environment), `preview.yml`,
   `tools/verify-live.mjs`, `_headers`, `_redirects`, the web manifest and icons.

**Upstream:** theme tokens export.

**Exit:** the synthetic fixture build cold-starts offline in Playwright WebKit. An installed iPhone
offline cold start remains a Phase 6 pre-launch test (W-19).

### Phase 3: read and find (2–3 weeks, 12 PRs + 1 upstream)

1. Theme tokens, the boot script and base components.
2. Tab shell, router, motion.
3. `install-guide`, `in-app-browser-gate`, welcome and first download.
4. `library`: book bar, list, Hymn of the Day.
5. `number-jump` keypad.
6. `search` screen.
7. `reader` core: header, verses, chorus, the reader layouts.
8. `repeat-marks` in the reader, with the VoiceOver text.
9. Page swipe, dock, focus mode.
10. `auto-scroll` and `keep-awake`.
11. Settings basics (text size, spacing, show/hide, Inter only) and the `hymn-updates` sheet.
12. About and Licences.

**Upstream:** real-data checks in Kuki-Labu-Data CI.

**Exit:** the synthetic fixture golden set passes and the reader flow is verified in WebKit. Real-data
golden checks and any production deployment remain deferred until after review (W-16, W-19).

### Phase 4: user data (1.5 weeks, 7 PRs + 2 upstream)

1. `favourites` with collections and undo.
2. `history`.
3. `setlists`: list and editor.
4. `setlists` run mode with auto-advance.
5. `setlists` share and import (file and pasted text).
6. `backup` save and restore (`files.ts`).
7. `backup-reminder` and the storage line in the Hymn data sheet.

**Upstream:** lyric card layout vector; font subset check.

**Exit:** Android → web → Android backup round trip with every row type and setting using synthetic
fixtures. The corresponding real-iPhone round trip remains a Phase 6 pre-launch test (W-19).

### Phase 5: polish and parity (2 weeks, 10 PRs)

1. `chords` view. Transpose is not in v1.0 (W-124).
2. `chords` editor and palette.
3. `chords` files (`.cho` import and export).
4. `share-card` renderer (Inter, Android's fit loop, `card-layout.json`).
5. `share-card` sheet: render before the tap, fallbacks.
6. All 20 styles × 9 themes, with the contrast test.
7. UI style studio.
8. `style-customizer` screens (23 option sets). **Back in v1.0** (W-136, replacing W-125); the
   settings already exist from Phase 1.
9. Fonts on demand (`tools/build-fonts.mjs`, font cache; W-128).
10. Icon packs. **Back in v1.0** (W-136, replacing W-129), picked in the style customizer.
11. Full parity (W-136): horizontal swipe between books and tabs in Library, Search and Saved, and
    Android's reader ⋮ actions (share text, copy, add to setlist, add to collection).

Drive sync is out of scope for v1 (W-17); no Phase 5 sync spike is required.

**Exit:** a side-by-side design review with the APK.

### Phase 6: launch (1–1.5 weeks, 5 PRs + 1 upstream)

1. Fixes from the device QA matrix.
2. Myanmar network tests (§6) and notes.
3. Final docs.
4. `CHANGELOG.md` → `## [1.0.0]`; deploy; tag `v1.0.0`.
5. A short "how to install" page for church groups (synthetic screenshots only).

**Upstream:** the website's privacy section and "iPhone" button (OD-7).

**Exit:** the owner signs off; the link is shared.

**Total:** about 10–14 weeks, about 59 PRs here and 9 upstream.

---

## 6. Device QA matrix (before launch and each minor release)

| Area | Cases |
|---|---|
| Devices | the floor device (OD-4), iOS 16.x, 17.x, 18.4+, 26; one iPad |
| Install | Safari, Chrome and Edge on iOS; in-app browsers show "Open in Safari" |
| Offline | install → first download → airplane mode → force-quit → cold start → read, search, save |
| Durability | unused for 8+ days, then open; a nearly full phone |
| Updates | a new app shell while the app is open (Reload prompt); a new pack (atomic; the old data stays on failure) |
| Backup | iPhone ↔ iPhone, **Android → iPhone and iPhone → Android** with every row type and setting |
| Accessibility | VoiceOver on Library, Search, Reader (repeat marks), Saved; largest App text size; Reduce Motion |
| Reader | auto-scroll in Low Power Mode, page swipe, keep-awake (18.4+), rotation, dark themes with no white flash |
| Share | image to Photos, Messenger and Viber; text; a setlist file |
| Origin | a deployment hash URL shows the origin guard; production works only on `kuki-labu.pages.dev` |
| Network | install, first download and an update from the main Myanmar mobile networks and home fibre, with and without a VPN |

## 7. Budgets

| Item | Budget | Measured now |
|---|---|---|
| All static JS/CSS chunks, including the service worker | ≤ 175 KiB (179,200 B) gzip, v1.0 hard ceiling (W-135) | 173,396 B (with the Aa sheet's lyrics pickers, W-140) |
| Default font (Inter, 4 weights) | ≤ 100 KB | about 96 KB |
| Sealed pack | warn above 1 MB | about 201 KB (769 KB JSON) |
| First install total | ≤ 0.5 MB | about 0.36 MB (≈ 3 s at 1 Mbps) |
| Offline cold start to Library, floor device | < 1.5 s | (device) |
| Search per keystroke, 755 entries, floor device | < 50 ms | (device) |
| Pack import, floor device | < 3 s | (device) |

## 8. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| The publisher objects to the public web edition | medium | high | Access-code edition (OD-1 option B) without a new pack format |
| The web key is pulled from the JavaScript and the texts copied | high | medium | Deterrence only, said plainly; the notice; `noindex` |
| The name `kuki-labu` on `pages.dev` is taken or lost | low | very high | Create the project first in Phase 0; 2FA; never delete it |
| Cloudflare closes Pages or the account is lost | low | very high | Backup reminder; a written move plan (backup on the old origin, restore on the new); the origin guard updated by decision |
| The origin is blocked on a Myanmar network | low–medium | high | Network tests before launch; a VPN note; a mirror only as a separate install |
| TypeScript search differs from FTS5 bm25 | medium | medium | Phase 0 spike; exact top-3 vectors; sqlite-wasm fallback by decision |
| iOS clears the app's storage | low (installed) | high | `persist()`, the backup reminder, re-download, restore first in Saved |
| Android and web drift apart | medium | medium | The pin, vectors, the weekly watch, the deploy's lag check |
| Bump PRs pile up | medium | low | One bump per PR, weekly; small vector files |
| Image share fails on some iOS versions | medium | low | Render before the tap; the "Touch and hold to save" fallback |
| The 15.4 fallbacks cost too much | medium | medium | Phase 0 spike; raise the floor to 16.4 by decision |
| Readers open the link inside Facebook or Messenger | high | medium | In-app browser gate with Copy link |
| Scope grows (23 option sets, 80 font files) | medium | medium | The Phase 5 cut line; fonts on demand |

## 9. Out of scope for v1

- App icon choice, the APK updater, haptics, Android wallpaper colours (DYNAMIC kept as a value).
- Drive sync in v1 (owner decision, W-17).
- Push notifications. Hymn of the Day stays a Library card.
- An App Store wrapper (Capacitor or similar). The domain port and vectors would carry over.
- A Thadou UI. Android D-13 keeps it possible: every string already comes from resources.

---

## Appendix A. Android domain → TypeScript (38 files)

| Android `app/.../domain/` | This repo `src/` | Phase | Vector |
|---|---|---|---|
| `model/Models.kt` | `models/hymn.ts`, `models/user.ts` | 1 | — |
| `Normalize.kt` | `domain/normalize.ts` | 1 | `normalize.json` |
| `SearchRank.kt`, `NoSpaceSearch.kt`, `Snippet.kt`, `DidYouMean.kt`, `SearchGroups.kt` (+ `HymnRepository.search`) | `domain/searchRank.ts`, `noSpaceSearch.ts`, `snippet.ts`, `didYouMean.ts`, `searchGroups.ts`, `searchService.ts` | 1 | `search.json` |
| `NumberJump.kt`, `BookShortName.kt`, `BookOrder.kt`, `BarLabels.kt` | same names | 1 | `number-jump.json`, `book-order.json`, `bar-labels.json` |
| `RecentSearches.kt` | `domain/recentSearches.ts` | 1 | `recent-searches.json` |
| `RepeatMarks.kt` | `domain/repeatMarks.ts` | 1 | `repeat-marks.json` |
| `ChordPro.kt`, `ChordSheet.kt`, `ChordPalette.kt` | same names | 1 | `chordpro.json`, `chord-sheet.json`, `chord-palette.json` |
| `Backup.kt` | `domain/backup.ts` (+ `settingsRestore.ts` from `SettingsStore.restoreBackupValues`) | 1 | `backup.json` |
| `SetlistShare.kt`, `SetlistOrder.kt`, `SetlistRun.kt` | same names | 1 | `setlist-share.json`, `setlist-order.json` |
| `ShareText.kt` | `domain/shareText.ts` | 1 | `share-text.json` |
| `AutoScrollMath.kt`, `PageSwipe.kt`, `ReadingFormat.kt`, `SolfaLine.kt`, `TitleCase.kt` | same names | 1 | one file each |
| `DailyHymn.kt`, `HistoryDays.kt`, `EntryRows.kt` | same names | 1 | one file each |
| `UiVariantModels.kt` | `domain/uiVariants.ts` | 1 | `ui-variants.json` |
| `HymnDataManifest.kt` | `domain/hymnDataManifest.ts` | 1 | `manifest-policy.json` |
| `SyncFile.kt`, `SyncMerge.kt` | same names | out of scope for v1 (W-17) | later |
| `CollectionsCodec.kt`, `CollectionsMove.kt` | not ported | — | they move collections from old Android settings into setlists (Android D-43); the web has no such settings, and backup collections go through `Backup.kt` (Android D-176) |
| `AppIcon.kt`, `AppUpdateModels.kt`, `UpdateFormat.kt` | not ported | — | Android-only (§9) |

## Appendix B. Sources

- Android repo `Alalkipgen/Kuki-Labu` at `3e239c7` (1.0.3 plus shared vectors): `domain/`, `data/`, `ui/`, `tool/`,
  `.github/workflows/`, `docs/` (ARCHITECTURE, DATA, DESIGN, DECISIONS to D-206), `strings.xml`,
  `fixtures/`.
- Measurements on 2026-12-22: the real release pack (sizes and counts only; the file was deleted),
  the fonts as WOFF2, GitHub release downloads tested for CORS.
- WebKit, "Updates to Storage Policy" (2023-08-10): https://webkit.org/blog/14403/updates-to-storage-policy/
- WebKit, "WebKit Features in Safari 26.0" (2025-09-15): https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- OpenPWA, "Home Screen web app storage isolation on iOS" (2026-10-08): https://openpwa.net/reference/storage/home-screen-storage-isolation/
- Cloudflare Pages docs: headers https://developers.cloudflare.com/pages/configuration/headers/ and
  limits https://developers.cloudflare.com/pages/platform/limits/
- MDN compatibility data and OpenPWA on Screen Wake Lock in Home Screen apps (iOS 18.4).
