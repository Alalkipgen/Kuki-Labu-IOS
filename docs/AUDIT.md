# Phase audit

Run `node tools/audit-pwa.mjs --phase N` after each phase. A nonzero exit blocks the next phase.
Future features say `not applicable yet`; a required verification without an implementation fails,
not passes. The initial harness is intentionally incomplete and must be expanded with real checks as
features arrive. The tracked-path check is not a complete content or secret scan.

Phase 0 requires pinned vectors with complete runners, the fixture search spike, the tracked-content
pattern scan, present-source guards, the TypeScript domain AST boundary/purity guard and a real desktop WebKit floor-spike run. CI installs WebKit,
fetches the synthetic fixture and runs the phase audit. WebKit is forced even if a browser override
is set. Physical iPhone testing remains mandatory before production, not a Phase 0 CI gate (W-19).
Desktop tests do not establish device results. Unicode runtime differences remain open (W-20).
Production credentials and live deployment are deferred (W-16). Do not replace a failed check
with a marker file, a stub, a skipped test or a fabricated device result.

## Tracked-content scan

Run `node tools/scan-tracked.mjs`. It scans tracked paths, working-tree bytes and Git index bytes
for restricted real-data paths, private-key headers and common token formats or credential
assignments. It reports paths and categories, never matched values, and refuses unreadable files or
tracked symlinks. Tests use synthetic patterns, never actual secrets or lyrics.

This is a pattern-based guard, not proof that every possible secret or real lyric is absent; it
does not scan untracked files or Git history. Never add real hymn data or secrets in the first place.

## App shell build

`npm run build` builds the app and then `dist/sw.js`. The shell has no screens or font yet, so its
size result covers JavaScript only so far and says nothing about first-install size.
`npm run e2e` rebuilds and runs the offline reload in Playwright WebKit on the synthetic fixture.

## Generated strings

`npm run strings:check` regenerates in memory from the pinned Android XML, the web XML and the
Android-only exclusion list, then compares exact bytes with `src/strings.gen.ts`. The check is
separate from UI-literal auditing, which remains required once UI files appear.

## UI strings

`tools/audit-ui-strings.mjs` (also part of `npm run check`) parses every Svelte, TypeScript,
JavaScript and CSS file under `src/ui/`. It fails on letters written in markup, snippet arguments
or CSS `content`, on hardcoded `aria-*` text, `title`, `alt`, `placeholder` and similar attributes,
on literal values of names such as `label` or `message`, and on any two-word sentence in code.
Findings give the file and line, never the text. It is a lexical guard: a single word kept under an
unrelated name and rendered later can pass, so review still matters.

## Phase gates and local WebKit

Phase 1 requires domain fixture search and the Android backup round trip. Phase 2 introduces
network isolation; Phase 3 introduces production search and UI boundaries and text checks.

The original app-shell checks (W-59, before W-113): only `src/sw.ts` may fetch and only `src/platform/env.ts` may read the
user agent. Once the worker exists, or at phase 2, its suite and `tools/sw-contract.mjs` on the
built `dist/sw.js` must pass (shell precached, `/pack/*` never cached, other origins untouched),
`tools/check-budgets.mjs` must pass on `dist/` (all static JS/CSS chunks, including the service worker, total at most 175 KiB (179,200 B) gzip (W-135); the default font remains at most 100 KiB), and `e2e/offline-reload.spec.ts` must run in WebKit
and go offline. `data/hymnUpdates.ts` stays failing until its W-113 verification exists.
The source audit permits only two exact HTTPS destinations as literal `href` values on anchors in
`src/ui/screens/About.svelte`: `https://github.com/Alalkipgen/Kuki-Labu` and
`https://alalkipgen.github.io/Kuki-Labu/privacy.html`. Other URLs, dynamic href expressions,
attribute spreads, and links in other files do not receive this exception. Fetch permissions and
all other network API bans are unchanged; the two links are navigation, not fetch exceptions.
Phase 1 also requires the planned domain files, settings and backup model files, and the merged backup, setlist-share and chordpro pins to exist; presence is not proof of correctness. The vector runner and behavior tests remain mandatory. If a later feature appears early, its unfinished verification still fails closed. These gate
positions do not implement or waive any missing test.

On local Amazon Linux only, `--skip-local-webkit` reports WebKit as skipped, not passed; the
flag is rejected in GitHub Actions and other CI. The Ubuntu `floor-spike` job must run real
WebKit on every PR and on main, without that flag. A local result with the flag is not a
substitute for CI. Physical iPhone testing remains a pre-launch requirement.

## Android backup codec smoke

The `backup-android` CI job compiles the pinned Android backup source and tests its own
synthetic JSON round trip. This does not run a web codec and does not satisfy the Phase 1
Android → web → Android backup gate. That gate remains failing until the real cross-platform
round trip is implemented and verified.

Backup Android smoke failures emit a GitHub Actions error annotation with the failure's first
line. This aids diagnosis when CI job logs require sign-in; it never changes the exit status or
prints backup contents.

Backup test tooling may try fixed Maven Central mirrors if a download fails. Every downloaded
artifact still must match its pinned digest; redirects are not followed.

## Production screen gates

Once a screen exists, or at phase 3, the audit runs its gate spec against the built app in WebKit
with `tools/audit-ui.config.mjs`. The specs and the fixture setup live in `tools/`, so a feature
change cannot edit them; feature code meets the page contract below. The setup reports the app as a
Home Screen app, installs the synthetic fixture in IndexedDB and waits for `<html data-boot="ready">`.

Search (`tools/audit-search-ui.spec.mjs`, W-64), for every row of `golden-search.tsv`:

- `/search` has exactly one `searchbox` (an `<input type="search">`).
- Results sit in `[data-search-results]`, which sets `data-query` to the typed value together
  with the rows for that value.
- Each result row has `data-entry="bookId/number"`; the first three, in page order, equal the
  golden exact-match list first. If it has fewer than three entries, independently vector-tested
  no-space matches may follow, in their Android order, up to three total. The gate derives these
  additional matches from the synthetic fixture; it does not discard or reorder golden hits.

Reader (`tools/audit-reader-ui.spec.mjs`, W-65), on `/reader/:bookId/:number` for every fixture
hymn with repeat marks:

- Each lyric line is an element with `data-line` set to the source line, marks included.
- A marked line draws words and `×n` pills (`[data-repeat]`) inside `[data-shown]`, which is
  `aria-hidden="true"`; outside it, the line's readable text is `repeatMarks.spoken()` with the
  `reader_repeat_*` strings. A plain line reads as its own text.
- A line in a repeated group has `data-group-part` (`START`, `MIDDLE`, `END` or `ALONE`) and a
  visible `[data-repeat-bar]` that is `aria-hidden="true"`.

Share card (`tools/audit-share-card.spec.mjs`, W-122), once a `lyricCard` file exists (or at
phase 5), on a fixture hymn with inline and group marks:

- The reader's "More options" button opens a dialog with a "Lyric card" button, which opens a
  dialog of that name with one button per verse ("Verse n") and "Chorus" (`aria-pressed`), and
  "Share image", disabled until the picture is ready.
- Each card is drawn with `fillText` and encoded with `canvas.toBlob`. Every line of a marked
  verse is drawn with `×n` in place of its marks, in order; `{`, `}` and `(n)` are never drawn.
- "Share image" calls `navigator.share` with one PNG file synchronously in the tap's handler,
  and draws nothing after the tap, so iOS keeps the user activation.


## Hymn update network gate (W-113)

The exception for `src/data/hymnUpdates.ts` is limited to the exact reviewed transport in
`tools/hymn-network-contract.mjs`; any byte change fails the source audit. It permits only
validated same-origin `/pack/` names, GET requests without credentials, redirects or caches,
production-origin enforcement, and bounded streaming reads. The gate-owned contract tests
exercise invalid paths, origins, redirects, statuses and size limits. When the transport exists,
the phase audit also requires its enabled feature test and contract suite. This is network
isolation only: manifest signature and pack verification remain mandatory in the importer.
