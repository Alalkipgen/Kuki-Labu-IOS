# Architecture

How Kuki Labu for iPhone fits together, and how it is tested. Behaviour that Android owns is
described in Android's docs and tested here through the shared vectors (docs/UPSTREAM.md); this
document covers how the web app carries it.

## 1. Shape

```
 Alalkipgen/Kuki-Labu (Android, public)            Alalkipgen/Kuki-Labu-Data (private)
   domain code, design, strings, fonts,               real hymn data
   shared test vectors, data tools                          │
          │  pinned by upstream.lock.json                   │ read-only deploy key
          ▼                                                 ▼
 Alalkipgen/Kuki-Labu-IOS (this repo) ── deploy.yml (owner approves, environment "web") ──┐
   TypeScript port + Svelte UI + service worker                                           │
                                                                                          ▼
                                     https://kuki-labu.pages.dev  (Cloudflare Pages, permanent origin)
                                       app shell + fonts + /pack/manifest.json(.sig) + /pack/hymns-v<N>-<hash8>.klp
                                                                                          │
                                                                                          ▼
                                     iPhone / iPad: Home Screen web app, offline after the first download
```

- **One app, one origin.** The origin `https://kuki-labu.pages.dev` is the user's data: IndexedDB,
  the service worker, storage persistence and the Home Screen icon all belong to it. It never changes
  (permanent origin, W-3).
- **Static only.** No server code, no accounts, no analytics. Everything the app fetches comes from
  its own origin.
- **Offline first.** After the first download the app works in airplane mode. Only hymn updates
  (started by the reader) and app-shell updates use the network.

## 2. Layers and the dependency rule

```
ui/        Svelte 5 components: screens, sheets, reader, chords, share card
  ↓
state/     runes stores (*.svelte.ts): app, corpus, user, settings, router
  ↓            ↘
domain/    pure TypeScript port of Android's domain/ (no DOM, IndexedDB, fetch or Svelte)
models/    plain types shared by every layer
  ↑
data/      IndexedDB, pack open/verify/import, hymn updates, backup file I/O
platform/  environment detection, service-worker registration, storage persistence,
           keep-awake, share, file pickers
```

Rules, checked in CI by an import-graph lint:
- `domain/` imports only `domain/` and `models/`.
- `ui/` imports only `state/`, `models/`, `theme/` and `strings.gen.ts`; never `data/` or `platform/`.
- `data/` and `platform/` never import `ui/` or `state/`.
- No `{@html}`, no `innerHTML`.

## 3. Repository layout

The string generator reads pinned Android resources plus web-only XML, excludes listed Android-only resources, and checks generated TypeScript byte-for-byte. The app shell boots without screens so far; code arrives phase by phase (docs/PLAN.md).

```
Kuki-Labu-IOS/
├── AGENTS.md  README.md  CHANGELOG.md  LICENSE (Apache-2.0)
├── docs/                      UPSTREAM, ARCHITECTURE, DESIGN, DATA, DECISIONS, PLAN
├── upstream.lock.json         the Android pin (docs/UPSTREAM.md §2)
├── upstream/                  vendored, read-only: vectors/, strings.xml, keys/web-signing.pub
├── .upstream/                 gitignored: fetched fixture, golden set, font TTFs, data tools
├── strings/web.xml            web-only UI strings, Android XML format
├── index.html                 iOS meta tags, manifest link, hashed inline theme-boot script
├── vite.config.ts             app build; vite.sw.config.ts builds dist/sw.js after it
├── vite.themes.ts             theme CSS and style specs as virtual modules, shared with Vitest
├── playwright.config.ts       the offline reload in e2e/, on the built app
├── public/                    manifest.webmanifest, icons, _headers, _redirects, robots.txt
├── src/
│   ├── models/                hymn.ts, user.ts, settings.ts, pack.ts, backup.ts
│   ├── domain/                one file per Android domain file (docs/PLAN.md Appendix A)
│   ├── data/                  db.ts, packOpen.ts, manifest.ts, importer.ts, hymnUpdates.ts, backupIO.ts
│   ├── state/                 app, corpus, user, settings, router (.svelte.ts)
│   ├── platform/              env.ts, originGuard.ts, persist.ts, wakeLock.ts, share.ts, files.ts, swRegister.ts
│   ├── theme/                 tokens.ts + tokens.gen.ts (20 UiStyles, 9 ThemeChoices), icons.ts + iconPacks.ts
│   ├── ui/                    screens/, reader/, chords/, share/, sheets/, components/
│   ├── strings.gen.ts         GENERATED from upstream/strings.xml + strings/web.xml
│   ├── sw.ts                  service worker (shell + default font; never the pack)
│   └── main.ts
├── tests/                     vitest: domain units, vectors/, data/ (fake-indexeddb), theme contrast
├── e2e/                       Playwright WebKit smoke tests on the fixture build
├── tools/                     upstream-sync.mjs, gen-strings.mjs, build-fixture-pack.mjs,
│                              seal.mjs, build-fonts.mjs, preview-stage.mjs, check-budgets.mjs, verify-live.mjs
└── .github/workflows/         ci.yml, upstream-watch.yml, preview.yml, deploy.yml
```

## 4. Data model: Work / Text / Entry

The same model as Android (Android ARCHITECTURE.md §2):
- A **text** (`HymnText`) is one hymn's words, ID `<book>-<number>` ("houbungla-001"), never reused.
- An **entry** places a text in a book at a number. **EntryKey (bookId, number)** is the key for
  navigation, favourites, history, setlists, collections and chords (Android D-19).
- A **book** (`BookInfo`) has an id, a title, a rights status and its entries in order.

Types live in `src/models/hymn.ts` and `src/models/user.ts`, field for field as Android's
`domain/model/Models.kt` and `user.db` version 6 (docs/DATA.md §6).

## 5. Runtime flow

**Boot**
1. The inline theme-boot script reads the saved look from `localStorage` and sets
   `data-style`/`data-theme` on `<html>` (no white flash on dark themes).
2. `platform/env.ts` decides the mode: Safari or other browser tab, in-app browser, or Home Screen
   app (docs/DESIGN.md §8).
3. Open the `kuki-hymns` database. With no corpus: onboarding and first download. With a corpus:
   load summaries and the search index into memory (755 entries today), full texts on demand.
4. Hydrate user data from `kuki-user`.
5. Register the service worker.

**First download and hymn updates** (the same path; docs/DATA.md §4)
1. `GET /pack/manifest.json` and `.sig` with `cache: 'no-store'`; verify the signature and policy.
2. `GET /pack/hymns-v<N>-<hash8>.klp`; check size and SHA-256.
3. Open the KLP2 pack with the web key, gunzip, parse, validate against the manifest.
4. Normalize and build the search index in memory.
5. Write everything in **one** IndexedDB transaction; swap the in-memory corpus after `oncomplete`.

**Reading** never touches the network. Favourites, history, setlists, chords and settings write to
`kuki-user` at once.

## 6. Storage

| Database | Store | Key | Indexes | Holds |
|---|---|---|---|---|
| `kuki-hymns` v1 | `meta` | `"current"` | — | `dataVersion`, `contentHash`, `keyId`, `packMode`, `importedAt`, `indexKey`, `normalization` |
| | `books` | `id` | — | `BookInfo` with the entry order |
| | `songs` | `id` | — | the pack's song, mapped to `HymnText` on read (as Android's `bodyJson`) |
| | `entries` | `[bookId, number]` | `bySong` | `{bookId, number, songId}` |
| | `search` | `[bookId, number]` | — | normalized title, first line, writer, body |
| `kuki-user` v1 | `favourites` | `[bookId, number]` | `byAdded` | |
| | `history` | `[bookId, number]` | `byViewed` | trimmed to 100 on every write |
| | `setlists` | `id` (auto) | `bySyncId` (unique) | |
| | `setlistItems` | `[setlistId, bookId, number]` | `bySetlist` | `position` |
| | `collections` | `id` (auto) | `bySyncId` (unique) | favourites' collections (Android D-176) |
| | `collectionItems` | `[collectionId, bookId, number]` | `byCollection` | |
| | `userChords` | `[bookId, number]` | — | ChordPro text |
| | `settings` | Android setting name | — | typed values (docs/DATA.md §6.3) |

- Corpus and user data are separate databases: a hymn import never touches user data.
- The look settings (`ui_style`, `theme`, `font_preset`, `app_text_scale_percent`) are mirrored to
  `localStorage` only for the first paint; IndexedDB stays the truth.
- Schema changes bump the database version with an `onupgradeneeded` migration and a test.
- A small promise wrapper (`data/db.ts`, about 60 lines, tested) replaces an IndexedDB library.

## 7. Search pipeline

A port of Android's `HymnRepository.search` with `SearchRank`, `NoSpaceSearch`, `Snippet`,
`DidYouMean`, `NumberJump` and `SearchGroups`. Android uses SQLite FTS5 with a trigram tokenizer;
the web reproduces its results in memory.

1. **Number-jump first:** "145", "HB 145", "Houbungla 145" (codes HBL, LDL, LCM and full titles) →
   tier 0.
2. `q = normalize(raw)`. Under 3 characters: no text search (the trigram rule).
3. **Phrase pass:** entries whose `normalizedBody` contains `q` (FTS5 trigram phrase = substring).
   The book filter applies here.
4. **Loosening**, only if step 3 found nothing: entries that contain every token of
   `looseningTokens(q)` (tokens of 2+ characters).
5. **Tier** (`SearchRank.tierOf`): title 1, first line 2, lyric line 3, writer 4 (only with no
   lyric line). Writer names never count as lyrics.
6. **Order:** tier, then bm25 as SQLite FTS5 computes it: `k1 = 1.2`, `b = 0.75`,
   `IDF = ln((N − n + 0.5)/(n + 0.5))` (floored at 1e-6), `N` = all hymns (the book filter does not
   change it), `n` = hymns containing the phrase or token, `f` = occurrences, `|D|` = the body's
   trigram count, `avgdl` = the mean. Ties keep import order.
7. **No-space tier 5:** `NoSpaceSearch` (compact query of 4+ characters) for entries not found yet.
8. **Snippets** for the first hits (`Snippet`); later hits show their first line.
9. **Groups:** `SearchGroups` → number, titles, lyrics, writer, no-space, with counts.
10. **Did you mean** when nothing is found.

The index is built at import (`normalizedTitle`, `normalizedFirstLine`, `normalizedWriter`,
`normalizedBody`) and keyed `"<contentHash>:<INDEX_FORMAT>"`; it is rebuilt when
the key differs.

**Acceptance:** the shared `search.json` vectors and the fixture golden set give exactly Android's
top-3 for every query; the real golden set (private CI) reaches at least 90 % top-3 and no less than
Android. If bm25 parity cannot be reached, the fallback is an in-memory sqlite-wasm with Android's
FTS5 table definition, loaded lazily (decision needed first).

## 8. The domain port

- One TypeScript file per Android domain file, the same public names and constants, camelCase
  file names (`SearchRank.kt` → `searchRank.ts`). The full map is docs/PLAN.md Appendix A.
- **Java semantics where Kotlin relies on them.** `normalize.ts` works per UTF-16 code unit:
  `isLetterOrDigit` is Unicode Lu, Ll, Lt, Lm, Lo, Nd only (not Nl or No); Java's whitespace set
  includes U+2028/2029 and excludes U+00A0, U+2007 and U+202F; the collapse uses Java's ASCII `\s`;
  `trim` removes code units ≤ U+0020. The vectors cover each edge.
- Strings that Kotlin takes from `strings.xml` (for example the spoken repeat words) come in as
  parameters, exactly as in Kotlin.
- Every domain file lands with its unit tests and, where it has one, its vector runner.

## 9. Service worker and offline

- Hand-written `src/sw.ts`, a classic script. It precaches the document (as `/`), the web
  manifest, the Home Screen icon and the hashed JS, CSS and Inter's four weights listed by
  `vite.sw.config.ts`. Cache `shell-<buildHash>`.
- Cache-first for listed files only; every navigation gets `/`. Nothing is added at run time and
  nothing is revalidated in place, so one version's document and assets always match.
- **Atomic app updates:** a new worker precaches everything, then waits; no `skipWaiting()`
  mid-session unless the reader taps Reload on "Update ready" (W-66), which then reloads the page. Old `shell-*` caches are deleted on activate. Registered with
  `updateViaCache: 'none'`; checked when the app becomes visible, at most every 6 hours.
  `platform/swRegister.ts` reports a waiting version and applies it on Reload.
- **Never answers or caches `/pack/*`**, in any letter case or percent-encoding. Fonts chosen later
  are fetched by the app into the `fonts-v1` cache (W-127), which updates keep.

## 10. Startup and failure behaviour

| Situation | Behaviour |
|---|---|
| Opened in a browser tab | Install guide; no pack download in the tab (storage is not shared with the Home Screen app). |
| Opened in an in-app browser | "Open in Safari" with Copy link. |
| Home Screen app, no corpus | Library offers Download hymns; a tap checks and installs through the existing update flow, with progress, unavailable and retry feedback. Nothing downloads automatically. |
| Download or verification fails | Error with Try again; nothing is written; an existing corpus stays. |
| Corpus missing later (storage evicted) | Offer the download again; user data is checked separately. |
| User data missing | "Restore from backup" first on the Saved tab. |
| Manifest asks for a newer app (`minAppVersionCode`) | "Update the app" with Reload. |
| Origin is not `kuki-labu.pages.dev` in a production build | "Open kuki-labu.pages.dev" and no download (origin guard, W-12). |

## 11. Tests and CI

| Workflow | When | What |
|---|---|---|
| `ci.yml` → `check` | every PR and push | `npm ci`; upstream hashes (offline); regenerate strings and fail on a diff; import-graph lint; `svelte-check`; vitest (domain, vectors, data layer on `fake-indexeddb`, theme contrast); `vite build` of the fixture app; budgets |
| `ci.yml` → `compat` | every PR and push | `npm run upstream:fetch`; build the fixture pack with Android's `pack_data.py`; seal with `PackSeal.java` and open with `packOpen.ts`, and the reverse with `tools/seal.mjs`, each with a throw-away key; the fixture golden set must give Android's exact top-3; the fixture build data (`tools/fixture-pack.mjs`) must import |
| `ci.yml` → `e2e` | every PR and push | Playwright **WebKit** on the fixture build: boot, open a hymn, search, favourite, setlist, backup save and restore, offline reload |
| `upstream-watch.yml` | weekly, on demand | docs/UPSTREAM.md §5 |
| `preview.yml` | on demand, environment `preview` | the app with the synthetic fixture to `preview.kuki-labu.pages.dev`, noindex, never production (W-130) |
| `deploy.yml` | on demand from `main`, environment `web` (owner approves) | docs/DATA.md §5 |

The `compat` job now runs `tools/compat-check.mjs`: it reports not applicable until pack, sealing or
manifest code exists, then requires the matching `tests/compat/` suite and Android's `PackSeal.java`
(Phase 2 data gates, W-52). The golden-set comparison stays in the phase audit.

WebKit on Linux is not iOS Safari: it catches engine breaks early, and the device QA in
docs/PLAN.md §6 stays required.

**Budgets** (`tools/check-budgets.mjs`): all static JS/CSS chunks, including the service worker, ≤ 175 KiB (179,200 B) gzip in total (the v1.0 hard ceiling, W-135); the default font ≤ 100 KiB;
the sealed pack warns above 1 MB; on the floor device, offline cold start to the Library < 1.5 s,
search per keystroke < 50 ms, pack import < 3 s.

## 12. Dependencies

| Dependency | Why | Note |
|---|---|---|
| `svelte` 5, `vite`, `@sveltejs/vite-plugin-svelte`, `typescript` | UI and build | all static JS/CSS chunks ≤ 175 KiB gzip |
| `svelte-check`, `vitest`, `fake-indexeddb`, `@playwright/test` | checks and tests | dev only |
| `fflate` (inflate only) | gunzip where `DecompressionStream` is missing (iOS < 16.4) | bundled statically, used only there (sealed pack, W-54) |
| `wrangler` | deploy to Cloudflare Pages | CI only |

Not used, on purpose: Tailwind (the Android tokens map 1:1 to CSS custom properties), `idb`
(a tested 60-line wrapper is enough), `vite-plugin-pwa`/Workbox (a hand-written worker is easier
to audit), Kotlin/JS or Kotlin/Wasm (stdlib size, and Wasm GC needs Safari 18.2+), any CDN.

## 13. What is deliberately not here

- No server, account, analytics, cookies or third-party requests.
- No background hymn-update check: the reader starts it, as on Android.
- No push notifications, no app-icon choice, no haptics (Safari has no Vibration API), no APK updater.
- Drive sync is out of scope for v1 (W-17); a later release needs a new owner decision.
- No copy of Android behaviour that is not pinned and tested: if it is shared, it comes through the
  vectors.

### UI boundary audit

UI layer boundaries: `tools/audit-ui-ast.mjs` parses Svelte scripts and markup and TypeScript/JavaScript imports; direct data/platform imports, unsupported sources and dynamic imports fail closed. The audit includes regression tests. When UI source is absent, the source check reports not applicable yet.
