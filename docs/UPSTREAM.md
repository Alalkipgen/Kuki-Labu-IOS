# Upstream: how the Android repo stays the source of truth

Kuki Labu for iPhone ports the Android app. The Android repo,
[`Alalkipgen/Kuki-Labu`](https://github.com/Alalkipgen/Kuki-Labu), is the **upstream**. This
document says what it owns, how its files reach this repo, and how the two stay in step
(decision: upstream pin and shared vectors, W-5).

## 1. What Android owns and what this repo owns

| Area | Owner | Where it lives upstream | How it reaches this repo |
|---|---|---|---|
| Domain behaviour (normalize, search ranking, number-jump, repeat marks, chords, setlists, share text, auto-scroll maths, daily hymn, settings codecs, backup) | **Android** | `app/src/main/java/com/kukilabu/domain/` | ported by hand to `src/domain/`, checked by the shared vectors |
| Shared test vectors | **Android** | `fixtures/test-vectors/*.json` (new; generated and checked by the JUnit `SharedVectorsTest`) | **vendored** into `upstream/vectors/` |
| Backup file format | **Android** | `domain/Backup.kt`, `fixtures/test-vectors/backup.json` | vendored vectors; port in `src/domain/backup.ts` |
| Design tokens, sizes, styles and themes | **Android** | `ui/theme/`, `ui/reader/RepeatBadges.kt`, `ui/share/LyricCardLayout.kt`; exported as `fixtures/test-vectors/theme-tokens.json` and `card-layout.json` | vendored vectors |
| UI strings | **Android** | `app/src/main/res/values/strings.xml` | **vendored** as `upstream/strings.xml`, generated into `src/strings.gen.ts` |
| Home Screen icon | **Android** | `docs/brand/kuki-labu-lyre-512.png` (the Lyre, the default launcher icon) | fetched at the pin; copied into the build as `icons/icon-512.png` |
| Fonts (subset TTFs, OFL texts) | **Android** | `app/src/main/res/font/`, `app/src/main/res/raw/ofl_1_1.txt` | fetched at the pin; converted to WOFF2 into `public/fonts/` with their source hashes |
| Pack format (KLP2), manifest format and acceptance rules | **Android** | `tool/PackSeal.java`, `tool/publish_pack.py`, `domain/HymnDataManifest.kt`, docs/DATA.md | ported opener; compatibility test runs `PackSeal.java` at the pin |
| Web signing **public** key | **Android** | `tool/keys/web-signing.pub` (new) | vendored as `upstream/keys/web-signing.pub` |
| Synthetic fixture corpus and golden-search set | **Android** | `fixtures/data/`, `fixtures/test-data/golden-search.tsv` | **fetched** into gitignored `.upstream/`, never committed (it pins a few short phrases the Android device tests quote) |
| Data tools (`pack_data.py`, `validate_data.py`, `verify_published.py`, `publish_pack.py`) | **Android** | `tool/` | fetched at the pin by CI and the deploy workflow |
| Real hymn data | **Kuki-Labu-Data** (private) | `data/` | only the deploy workflow reads it (docs/DATA.md) |
| iOS platform layer, service worker, install guide, file pickers, share activation, storage persistence, onboarding, web-only strings | **this repo** | — | `src/platform/`, `src/sw.ts`, `strings/web.xml`, own tests |

## 2. The pin: `upstream.lock.json`

One file pins this repo to one Android commit. Everything vendored or fetched comes from that
commit and nothing else.

```json
{
  "schema": 1,
  "repo": "Alalkipgen/Kuki-Labu",
  "commit": "<40-hex commit on Kuki-Labu main>",
  "androidVersion": "1.0.3",
  "syncedAt": "2026-12-22",
  "vendored": {
    "upstream/vectors/normalize.json": { "from": "fixtures/test-vectors/normalize.json", "sha256": "<hex>" },
    "upstream/strings.xml":            { "from": "app/src/main/res/values/strings.xml", "sha256": "<hex>" },
    "upstream/keys/web-signing.pub":   { "from": "tool/keys/web-signing.pub", "sha256": "<hex>" }
  },
  "fetched": {
    "fixtures/data":                       { "gitSha": "<git tree object id>" },
    "fixtures/test-data/golden-search.tsv": { "gitSha": "<git blob object id>" },
    "app/src/main/res/font":               { "gitSha": "<git tree object id>" },
    "tool":                                { "gitSha": "<git tree object id>" }
  }
}
```

The initial pin predated the shared vectors and the web signing public key, so those optional
entries were absent until their upstream PRs landed; both are vendored now (the web signing key
since the `73f9be1` pin, W-141). `gitSha` is the Git tree or blob object ID;
vendored files separately use SHA-256. No fetched files are committed.

- `commit` must be on Kuki-Labu `main` (CI and the deploy check this).
- `androidVersion` is the newest Android release tag at or before `commit`. About shows it: "Matches
  Android 1.0.3".
- The deploy writes `commit` into the build, so every web release names the Android code it matches.

## 3. Vendored vs fetched

| | Vendored (`upstream/`, committed) | Fetched (`.upstream/`, gitignored) |
|---|---|---|
| What | vectors, `strings.xml`, the public web signing key | fixture corpus, golden-search set, font TTFs, data tools |
| Why | small text; a bump shows every change in the PR diff; the app build needs them offline | may carry phrases from the hymns (fixture pins), large binaries, or code this repo only runs |
| Checked by | SHA-256 in the lock, offline, on every CI run | tree SHA / SHA-256 in the lock after each fetch |

`npm run upstream:fetch` fetches the locked commit from the public repo (a blob-filtered,
sparse Git checkout, no token). It checks main ancestry, the Android version, Git object IDs,
fetched working-tree changes, and every vendored file against the source. `npm run upstream:check`
checks the lock and vendored SHA-256 hashes offline. CI runs both checks; local development can
run the fetch when it needs the fixture. The fetched checkout lives at `.upstream/android/`.

## 4. Shared test vectors

### 4.1 Format

Each vector file covers one Android domain file. Android writes it; this repo reads it.

```json
{
  "schema": 1,
  "name": "repeat-marks",
  "source": "app/src/main/java/com/kukilabu/domain/RepeatMarks.kt",
  "twin": "src/domain/repeatMarks.ts",
  "generator": "SharedVectorsTest.repeatMarks",
  "cases": [
    { "name": "one mark at the end", "call": "parse", "input": { "line": "Word word word (2)" }, "expect": { "pieces": [ … ] } }
  ]
}
```

- **Synthetic text only**: made-up words in the style of `tool/make_fixture.py`. A vector never
  quotes a hymn, and never quotes the fixture's pinned entries.
- `call` names the function; `input` and `expect` are plain JSON. Numbers are integers or exact
  decimals; byte outputs (backup, setlist share) are strings compared byte for byte.
- `twin` is the TypeScript file that must pass it. The bump PR lists files by `twin`.

### 4.2 Files (first set)

| Vector file | Android source | TypeScript twin |
|---|---|---|
| `normalize.json` | `Normalize.kt` | `src/domain/normalize.ts` |
| `search.json` (fixture corpus, by content hash: queries → exact top-3 EntryKeys, tier, group, snippet spans) | `HymnRepository.search`, `SearchRank.kt`, `NoSpaceSearch.kt`, `Snippet.kt`, `SearchGroups.kt`, `DidYouMean.kt` | `src/domain/search*.ts` |
| `search-rank.json` | `SearchRank.kt` | `searchRank.ts` |
| `number-jump.json` | `NumberJump.kt` | `numberJump.ts` |
| `book-order.json` | `BookOrder.kt` | `bookOrder.ts` |
| `book-short-name.json` | `BookShortName.kt` | `bookShortName.ts` |
| `bar-labels.json` | `BarLabels.kt` | `barLabels.ts` |
| `repeat-marks.json` | `RepeatMarks.kt` | `repeatMarks.ts` |
| `chordpro.json`, `chord-sheet.json`, `chord-palette.json` | `ChordPro.kt`, `ChordSheet.kt`, `ChordPalette.kt` | same names |
| `backup.json` (encode bytes, decode, counts, every error) | `Backup.kt`, `SettingsStore.restoreBackupValues` | `backup.ts`, `settingsRestore.ts` |
| `setlist-share.json`, `share-text.json` | `SetlistShare.kt`, `ShareText.kt` | same names |
| `auto-scroll.json`, `page-swipe.json`, `reading-format.json`, `daily-hymn.json`, `title-case.json`, `history-days.json`, `recent-searches.json`, `setlist-order.json`, `solfa-line.json` | the Kotlin file of the same name | the TS file of the same name |
| `ui-variants.json` (settings codec strings both ways) | `UiVariantModels.kt` (`VariantCodec`) | `uiVariants.ts` |
| `theme-tokens.json` (20 styles; 320 cases for every non-DYNAMIC theme and system mode: colours `#AARRGGBB`, radii, borders, shapes) | `ui/theme/` | `src/theme/tokens.ts`, generated `tokens.gen.ts` |
| `card-layout.json` (fixture cards: lyric px chosen, line breaks, block heights) | `LyricCardLayout.kt`, `LyricCardRenderer.kt` | `src/ui/share/cardLayout.ts` |
| `manifest-policy.json` (manifest accept/refuse cases for channel `web`) | `HymnDataManifest.kt` | `hymnDataManifest.ts` |

### 4.3 Android side (Kuki-Labu)

- `SharedVectorsTest` (JUnit, runs in Android `ci.yml`) has two modes:
  - **check** (default): computes every case with the Kotlin code and fails if the committed file
    differs. A Kotlin change that alters behaviour therefore fails until the vector is regenerated.
  - **update**: `./gradlew :app:testDebugUnitTest -PupdateVectors=true --tests '*SharedVectorsTest*'`
    rewrites the files. Inputs are listed in the test; outputs always come from Kotlin.
- `fixtures/test-vectors/README.md` lists every file with its source and twin (the table above).
- Kuki-Labu's AGENTS.md gains one rule: "A change to a domain file with a vector updates the vector
  in the same PR, and the PR text says 'iOS follow-up: <vector files>'."
- Kuki-Labu-Data's private CI adds a scan: no line of the real corpus appears in
  `fixtures/test-vectors/` or in this repo (exact match of lines of 18+ characters).

### 4.4 iOS side (this repo)

- `tests/vectors/<name>.test.ts` runs every case of `upstream/vectors/<name>.json`.
- A meta-test fails if a vector file has no runner, so a new upstream vector cannot be ignored.
- Cases are never skipped. A case that cannot pass yet blocks the bump PR until the port is done.

## 5. Bumping the pin

### 5.1 Automatic watch: `.github/workflows/upstream-watch.yml`

- Runs weekly (Monday 03:00 UTC) and on demand.
- Compares `lock.commit` with Kuki-Labu `main` through the GitHub compare API (public, no secret)
  for the watched paths: `fixtures/test-vectors/`, `fixtures/data/`, `fixtures/test-data/`,
  `app/src/main/res/values/strings.xml`, `app/src/main/res/font/`, `tool/keys/web-signing.pub`,
  `tool/PackSeal.java`, `tool/pack_data.py`, `tool/publish_pack.py`, `tool/validate_data.py`,
  `tool/verify_published.py`, `app/src/main/java/com/kukilabu/domain/`.
- If nothing changed: done. Otherwise it creates the branch `work/upstream-<sha7>`, runs
  `npm run upstream:sync -- --to <sha>`, commits `upstream: sync Android <version> (<sha7>) (W-5)`,
  runs the tests and opens a **draft PR** labelled `upstream`. The PR body lists:
  - each changed vector file, its twin, and how many cases now fail;
  - strings added, changed or removed;
  - Android domain files that changed **without** a vector change ("read these by hand");
  - font, key and tool changes.
- A PR opened with `GITHUB_TOKEN` does not start other workflows, so the watch runs the checks
  itself and puts the result in the PR body. The agent who ports the changes pushes to the same
  branch, which runs CI normally.

### 5.2 Manual bump

`npm run upstream:sync -- --to <sha-or-tag>`:
1. fetches the watched paths at that commit;
2. rewrites `upstream/` and the lock (hashes, `androidVersion`, `syncedAt`);
3. verifies and reports the pin and the number of vendored files.

The strings and font generators and the detailed bump summary are later-phase work; the initial
sync does not generate them. Review each bump and run the compatibility tests before merging.

### 5.3 Rules for a bump PR

- One bump per PR. The PR also contains the TypeScript changes that make every vector pass. A bump
  with failing vectors is not merged.
- Never edit `upstream/` by hand; CI recomputes the hashes.
- If the web must lag behind Android for a while (for example a feature the web cannot have yet),
  record it as a `W-n` decision naming the feature, and keep the pin before that change.
- The deploy refuses a pin that is not on Kuki-Labu `main`. It also refuses a pin behind the newest
  Android release in the watched paths, unless the run input `allow_lag` names the `W-n` that allows it.

## 6. When this repo finds an Android problem

1. Write it down as an issue in **Kuki-Labu** with the feature name first ("Search: the no-space
   tier misses …"), synthetic text only.
2. Fix it there, with the vector, under Kuki-Labu's rules.
3. Bump the pin here. The web never carries a private fix of shared behaviour.

## 7. Upstream work this repo needs (Kuki-Labu PRs, docs/PLAN.md Phase 0 and 1)

| Feature | Kuki-Labu change |
|---|---|
| Web edition record | An Android decision that records the public web edition (W-2) and the web channel, superseding for the web the discontinuation of the first PWA (Android D-37). |
| Shared test vectors | `fixtures/test-vectors/` + `SharedVectorsTest` (check and update modes) + README + the AGENTS.md rule of §4.3 |
| Theme tokens export | `theme-tokens.json` from the Kotlin theme, checked by the same test |
| Lyric card layout vector | `card-layout.json` from `LyricCardLayout` on fixture cards |
| Web channel in publish-pack | `publish_pack.py --channel web` (key id `web-1`, public key `tool/keys/web-signing.pub`, a web `minAppVersionCode`), tests in `tool/test_publish_pack.py` |
| Font subset check | Android's Merriweather subset keeps 1 603 glyphs (Inter: 614); subset it to the app's glyph set, which helps both apps |
| Real-data checks | Kuki-Labu-Data CI: the web golden search on the real corpus, and the no-hymn-text scan of §4.3 |

## Backup interoperability source

The pinned fetched paths include Android's `Backup.kt`, `SetlistShare.kt`, `UiVariantModels.kt`
 and `domain/model/Models.kt`, with Git object IDs in `upstream.lock.json`. Run
`npm run upstream:fetch` before `npm run backup:android-smoke`. The smoke test validates those
source objects against the locked commit, compiles them using integrity-checked pinned Kotlin
artifacts and round-trips synthetic JSON through the Android codec alone. It is infrastructure
for a future Android → web → Android test, not evidence that the web codec exists or is compatible.

### Ordered JSON infrastructure

The ordered JSON utility uses the shared Kotlin lexer to preserve object key order
and numeric lexemes without converting 64-bit integers to JavaScript numbers.
It validates and accepts strict JSON only;
it is not the Android backup codec or an interoperability test. Android's
additional accepted syntax and backup-specific validation remain to be ported
and verified against the pinned Kotlin implementation.

### Backup integer compatibility

The Kotlin Long lexer helper preserves Android's numeric conversion behavior,
including 64-bit values and exponent edge cases. The Android smoke job compares
synthetic tokens, including quoted and unquoted exponent edge cases, against the pinned Kotlin codec. This helper is not a backup
codec and does not count as an Android–web–Android round-trip test.

### Backup JSON formatting

The ordered JSON formatter preserves numeric lexemes and renders the four-space
layout used by Android's JSON encoder. Synthetic Android-produced documents
are checked against the pinned Kotlin codec in CI. This is formatting only, not
a backup codec or an Android–web–Android interoperability test.

Backup JSON lexer: the token reader is tested against the Kotlin JSON parser on synthetic cases.

### Backup codec round trip

The pinned Android backup vectors drive the codec tests. The Android–web–Android and web–Android–web synthetic round-trip harness compiles the pinned Kotlin codec. Java 17 decimal and hexadecimal numeric behavior is checked against Java; the round-trip also checks invalid inputs and a synthetic differential set. Phase 1 remains incomplete until all planned ports and pinned vectors pass the phase audit.


### Setlist share vectors

The pinned `setlist-share.json` runs against `src/domain/setlistShare.ts`, including byte-exact
encoding, cleanup and invalid-input cases. Saved imports and exports use this codec.


### ChordPro vectors

The pinned `chordpro.json` runs against `src/domain/chordPro.ts`; it covers chord validation,
UTF-16 positions and word grouping. The chord editor and display are not built yet.


### No-space search vectors

The pinned `no-space-search.json` runs against `src/domain/noSpaceSearch.ts`. The same bump updates
`backup.json` edge cases, which continue to run against `src/domain/backup.ts`. The search UI is
not built yet.


### Page swipe vectors

The pinned `page-swipe.json` runs against `src/domain/pageSwipe.ts`, covering gesture following,
edge resistance and settling. Reader gesture wiring is not built yet.


### Search suggestion vectors

The pinned `did-you-mean.json` runs against `src/domain/didYouMean.ts`, including UTF-16 edit
distance and vocabulary tie ordering. The search UI is not built yet.


### History day vectors

The pinned `history-days.json` runs against `src/domain/historyDays.ts`, covering inclusive
day boundaries, stable group order and book-number identities. The Saved history view uses this grouping.


### Reading format vectors

The pinned `reading-format.json` runs against `src/domain/readingFormat.ts`, covering Android
Float32 spacing and text-size parsing. Settings UI is not built yet.


### Title case vectors

The pinned `title-case.json` runs against `src/domain/titleCase.ts`, covering Android title
casing, display preservation, punctuation and whitespace. The library UI is not built yet.


### Recent search vectors

The pinned `recent-searches.json` runs against `src/domain/recentSearches.ts`, covering
Android ordering, case-insensitive replacement, restoration and capacity. UI is not built yet.


### Auto-scroll math vectors

The pinned `auto-scroll-math.json` runs against `src/domain/autoScrollMath.ts`, covering
Android timing, Float32 speeds and book-number duration keys. Reader wiring is not built yet.


### Search snippet vectors

The pinned `snippet.json` runs against `src/domain/snippet.ts`, covering phrase-first selection,
token fallback, UTF-16 spans and windowing. The search UI is not built yet.


### Hymn of the Day vectors

The pinned `daily-hymn.json` runs against `src/domain/dailyHymn.ts`, covering signed epoch
days, coprime rotation and book-number ordering. The library UI is not built yet.


### Setlist ordering vectors

The pinned `setlist-order.json` runs against `src/domain/setlistOrder.ts`, covering moves,
reordering, restore placement and book-number identities. The Saved setlist editor uses these ordering rules.


### Setlist run vectors

The pinned `setlist-run.json` runs against `src/domain/setlistRun.ts`, covering position and
previous/next neighbours by book-number identity. Reader run mode uses this sequence.


### Share text vectors

The pinned `share-text.json` runs against `src/domain/shareText.ts`, covering section order,
chorus repetition and text formatting using synthetic inputs. Share UI is not built yet.


### Solfa line vectors

The pinned `solfa-line.json` runs against `src/domain/solfaLine.ts`, covering note spellings,
accidentals and optional start text. The reader UI is not built yet.

### Entry rows vectors

The pinned `entry-rows.json` runs against `src/domain/entryRows.ts`, covering requested order,
missing rows, duplicates and explicit map-key lookup. The library UI is not built yet.

### Settings model

`src/models/settings.ts` mirrors the backed-up key types and defaults in Android SettingsStore.
Restore behavior and its merge rules are implemented separately.

### Search service fixture

`src/domain/searchService.ts` composes the pinned Android domain twins. The synthetic golden
fixture checks unfiltered and book-filtered top-three results against SQLite FTS5.

### Search groups vectors

The pinned `search-groups.json` runs against `src/domain/searchGroups.ts`, covering tier mapping,
group ordering, duplicates and visible limits. The search UI is not built yet.

### UI variants vectors

The pinned `ui-variants.json` runs against `src/domain/uiVariants.ts`, covering default overrides,
reader and preset choices, and saved-theme operations. Synthetic codec cases also run against Kotlin.

### Settings restore

`src/domain/settingsRestore.ts` follows pinned Android settings reset and merge rules. Synthetic
backup setting literals are also checked against the pinned Kotlin `Backup.settingValues`.

### Hymn manifest policy vectors

The pinned `manifest-policy.json` exercises Android structural checks and relative release paths.
The parser preserves signed 64-bit fields and follows Android typed JSON defaults.
Web checks are stricter on release mode, version tags and rights; signature and pack verification
are separate mandatory Phase 2 work, not supplied by this domain module.
`src/data/manifest.ts` now supplies the signature check, compared with `PackSeal.java` in the
`compat` job. `src/data/importer.ts` checks the pack's size, hash, header and contents before any
write; `domain/packContent.ts` ports `PackModels.kt` and the index text of `PackImporter.kt`.

### Phase 1 vector gate

The phase audit requires every documented domain vector to be pinned; the vector runner separately
rejects missing runners and executes every vendored case. A missing vector is never a pass.

### Chord sheet vectors

The pinned `chord-sheet.json` runs against `src/domain/chordSheet.ts`, covering key hints, word
spans, file names, read/write and chord editing using synthetic placeholders.

### Chord palette

The pinned `chord-palette.json` runs against `src/domain/chordPalette.ts`, covering note spelling,
scales, key signatures and chord transformations.
