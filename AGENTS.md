# AGENTS.md: hard rules for work in this repo

This repo is **Kuki Labu for iPhone**: a Home Screen web app (PWA) that ports the Android app
[Alalkipgen/Kuki-Labu](https://github.com/Alalkipgen/Kuki-Labu). Read, in this order:
docs/UPSTREAM.md (what Android owns and how it reaches this repo), docs/ARCHITECTURE.md,
docs/DESIGN.md, docs/DATA.md, docs/DECISIONS.md, then docs/PLAN.md for what to build next.

## 1. Source of truth (never break)

1. **The Android repo decides behaviour.** Domain behaviour (normalization, search ranking, repeat
   marks, chords, setlists, share text, auto-scroll maths, settings codecs), the design (tokens,
   sizes, styles, themes, strings), the backup file format and the shared test vectors are defined in
   `Alalkipgen/Kuki-Labu`. This repo ports them; it never redefines them.
2. **A behaviour change starts in Android.** If the web needs different behaviour, or a vector looks
   wrong, change Kuki-Labu first (its own PR, its vectors, its decision), then bump the pin here
   (docs/UPSTREAM.md, "Bumping the pin"). Never "fix" a vector in this repo.
3. **`upstream/` is read-only.** Files there are copies from the pinned Android commit, listed with
   their SHA-256 in `upstream.lock.json`. Only `npm run upstream:sync` writes them. CI fails on any
   hand edit.
4. **Web-only behaviour** (install guide, service worker, storage persistence, file pickers, share
   activation, keep-awake on iOS) belongs to this repo and is tested here, not with shared vectors.

## 2. Data, keys and secrets (never break)

1. **No hymn text in this repo.** No real lyric line, verse, chorus or hymn title, in any file,
   test, vector, screenshot, log, issue, PR text or commit message. The synthetic fixture corpus
   from Kuki-Labu is **fetched** into the gitignored `.upstream/` at test time and never committed
   (docs/UPSTREAM.md). Screenshots in docs use the fixture only.
2. **No pack key, no private key, no token in this repo**: not in code, config, tests, logs,
   artifacts or chat. The web pack key (`web-1`), the web signing key, the data deploy key and the
   Cloudflare token live only in the GitHub `web` environment (docs/DATA.md, "Keys and secrets").
   The only key material here is the **public** signing key vendored from Kuki-Labu
   (`upstream/keys/web-signing.pub`).
3. **Fixture builds seal with a throw-away key** generated during the build and never written to
   disk outside `dist/`. Previews and CI never see a real key.
4. **No real data in CI of this repo.** Pull requests, previews and tests use the fixture. Real data
   is touched only by the owner-approved deploy workflow, which uploads no artifact and logs counts
   and hashes only.
5. **Only settled books are published** (the Android release rule: `permission`, `public-domain`,
   `owner-decision`, proofread ≥ 1). The deploy uses Android's own tools for this; never bypass them.
6. If a task would need hymn text, a key or a secret in this repo, stop and ask the owner.

## 3. Naming: the feature name comes first (Kuki-Labu harness rule)

In reports, docs, code comments, commit messages, PR and issue text, **name the feature first**.
An ID number may follow in brackets; it never stands alone as the explanation of the work.

| Write | Never write |
|---|---|
| "Repeat marks: the ×n pill is 1.45 × 1.0 em (Android D-205)" | "Implemented D-205" |
| "Search: the no-space tier now matches Android (W-5)" | "Fixed W-5" / "Done #12" |
| `// Repeat marks: one pill per (n), as Android RepeatBadges.kt` | `// D-199` |
| `search: port the no-space tier (W-5)` (commit) | `W-5 port` |

- Feature names are in docs/DESIGN.md §12. Use them in file names, test names and branch names
  (`work/<feature-name>`), never work-label IDs ("P1-3", "TASK-7").
- Decisions of this repo are `W-n` (docs/DECISIONS.md). Android decisions are cited as
  **"Android D-n"**, so they cannot be mistaken for this repo's.
- Owner decisions still open are `OD-n` (docs/PLAN.md §2); cite them the same way: "iOS floor (OD-4)".
- A report to the owner says what changed for a reader of the app first, then the files, then the
  IDs. Write reports in the language the owner writes in.

## 4. Workflow

- One task = one branch `work/<feature-name>` = one PR, about **400 changed lines** at most
  (generated files such as `src/strings.gen.ts` and the vendored `upstream/` are not counted).
  Restate the task and the files before coding.
- Commit format: `<feature>: <summary> (W-n)`, for example `reader: draw the group bar (W-5)`.
  Identity `Notion AI <noreply@makenotion.com>` for agent commits.
- Exception: a fix that unblocks a red CI on `main` may land directly on `main`. Check CI after
  every push; red is blocking.
- Ambiguities go to the owner as GitHub issues. Never guess silently.
- **Definition of done:**
  - code and tests in the same change; CI green (`npm run check` locally, or CI as the check, and
    the PR says which);
  - the docs that describe the changed behaviour updated in the same change;
  - a `W-n` entry in docs/DECISIONS.md for a decision; a new dependency always needs one;
  - a line in `CHANGELOG.md` under `## [Unreleased]` for anything a reader of the app notices;
  - no TODO without an issue;
  - an upstream bump PR lists every vector file that changed and the TypeScript file it touched.

## 5. Code rules

- `src/domain/` is pure TypeScript: no DOM, no IndexedDB, no `fetch`, no Svelte. One file per
  Android domain file, same public names (`RepeatMarks.kt` → `repeatMarks.ts`). Every rule there is
  unit-tested, and byte-for-byte rules are tested with the shared vectors.
- Layers (checked in CI): `ui/` → `state/` → `domain/`; `state/` → `data/`, `platform/`.
  `ui/` never imports `data/` or `platform/`. `domain/` imports only `domain/` and `models/`.
- Entries are keyed by **EntryKey (bookId, number)** everywhere: navigation, favourites, history,
  setlists, chords. The text ID is only a lookup.
- **No `{@html}`** and no `innerHTML`. Lyrics, pills, chords and highlights render from typed pieces.
- **All UI text** comes from `src/strings.gen.ts`, generated from Android's `strings.xml` plus
  `strings/web.xml` for web-only text. Never edit the generated file; never hardcode UI text.
- Network code only in `src/data/hymnUpdates.ts` (same-origin `/pack/`, started by the reader) and
  the service worker (app shell and fonts, same origin). No analytics, no third-party requests.
  Drive sync, if the owner approves it later, needs its own decision.
- The service worker never caches `/pack/*`. The corpus lives only in IndexedDB.
- Imports are atomic: everything is verified and built before one IndexedDB transaction; on failure
  the old data stays.
- Use feature detection, never iOS version guesses, for fallbacks.
- No new dependency without a `W-n` entry. No CDN: everything is served from the app's origin.

## 6. iOS lessons (add one each time a device test or CI run teaches one)

- A Home Screen web app has its own storage, apart from Safari. Never download the pack in a
  Safari tab; the install guide comes first.
- Safari auto-commits an IndexedDB transaction that waits on a non-IndexedDB promise. Do all
  `await`s before opening the transaction.
- `navigator.share` needs fresh user activation. Prepare the file before the tap.
- Inputs need a font size of at least 16 px, or iOS zooms the page.
- Low Power Mode caps `requestAnimationFrame` at 30 fps. Animations use time deltas.
- Screen Wake Lock does nothing in a Home Screen app before iOS 18.4. Hide the setting there.
