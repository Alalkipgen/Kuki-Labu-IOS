# Data guide: hymn data, user data and keys on the web

The hymn data format, its rules and its tools belong to the Android repo (Android `docs/DATA.md`).
This document says how the web app gets the data, what it accepts, how user data and backups work,
and where every key lives.

## 1. Where the data lives

| Repository / place | Visibility | Holds |
|---|---|---|
| `Alalkipgen/Kuki-Labu` | public | the Android app, the data tools, the synthetic fixture, the shared vectors |
| `Alalkipgen/Kuki-Labu-Data` | private | the real hymn data (`data/`) and the real golden-search set |
| `Alalkipgen/Kuki-Labu-hymns` | public | Android hymn updates (not used by the web: GitHub release downloads send no CORS headers) |
| **`Alalkipgen/Kuki-Labu-IOS`** (this repo) | public | the web app's code and docs. **No hymn text, no pack key, no secret.** |
| `https://kuki-labu.pages.dev/pack/` | public | the web hymn pack: sealed, signed, settled books only |
| The reader's iPhone | private | the opened corpus and all user data, in IndexedDB |

What this repo may hold: code, docs, synthetic vectors (`upstream/vectors/`), Android's UI strings,
fonts, and the **public** web signing key. What it must never hold: hymn text (including the fixture
corpus, which is fetched, not committed), pack keys, private keys, tokens.

## 2. The web channel

The web is a third channel beside Android's, built by Android's tools from Kuki-Labu-Data
(web channel, W-7).

| Key id | Used by | Pack key lives in | Channel | Served from |
|---|---|---|---|---|
| `dev-1` | Android debug builds | Kuki-Labu `tool/keys/` (public) | none | — |
| `test-1` | Android test APKs | Kuki-Labu secrets | staging | Kuki-Labu-hymns prerelease |
| `prod-1` | Android releases | Kuki-Labu `release` environment | prod | Kuki-Labu-hymns `data-v<N>` |
| **`web-1`** | **this app, production** | **this repo's `web` environment** | **web** | **`kuki-labu.pages.dev/pack/`** |
| `fixture` | this app: CI, previews, local | nowhere: a throw-away key made by each build | none | the build itself |

- The web pack is the **same pack JSON** Android releases carry: `pack_data.py --release
  --require-real` (settled books, proofread ≥ 1). It is sealed with `web-1` and described by a
  manifest from `publish_pack.py --channel web`. There is no web-only pack format.
- A production build accepts only `web-1`; a fixture build accepts only `fixture`.

## 3. Formats (owned by Android)

**Sealed pack `hymns-v<N>-<hash8>.klp` (KLP2):** ASCII `KLP2`, a big-endian uint16 header length,
the header JSON `{"format":2,"keyId":"web-1","dataVersion":N,"contentHash":"…","packMode":"release"}`,
a 12-byte nonce, then AES-256-GCM of the gzipped pack JSON with every byte before the nonce as
additional data.

```ts
const key = await crypto.subtle.importKey('raw', webKey, 'AES-GCM', false, ['decrypt']);
const gz  = await crypto.subtle.decrypt(
  { name: 'AES-GCM', iv: nonce, additionalData: prefix, tagLength: 128 }, key, ciphertext);
const json = await gunzip(gz);   // DecompressionStream('gzip'), or fflate below iOS 16.4
```

**Manifest `manifest.json` + `manifest.json.sig`:** the fields `publish_pack.py` writes: `schema`,
`channel` (`web`), `packFormat` (2), `keyId`, `dataVersion`, `contentHash`, `packMode`, `songCount`,
`books` with hymn counts, `tag`, `file`, `size`, `sha256`, `minAppVersionCode`, `publishedAt`. The
signature is ECDSA P-256 / SHA-256 over the manifest's exact bytes, base64 DER; the app converts it
to P1363 for WebCrypto. The public key is `upstream/keys/web-signing.pub`.

**Web version code:** `MAJOR × 10000 + MINOR × 100 + PATCH` of `package.json` (1.2.3 → 10203). The
manifest's `minAppVersionCode` for the web uses this scale.

## 4. What the app accepts (hymn updates)

The port of Android's `HymnDataManifest` policy for channel `web`. Hymn updates run **only when the
reader starts them** (Settings › Hymn updates › Check), as on Android; the first download uses the
same path.

1. The manifest (≤ 64 KB) and signature (≤ 1 KB) come from the app's own origin, and the signature
   verifies against the web public key. No signature = refused.
2. `channel` is `web`, `keyId` is `web-1`, the file name matches `hymns-v<N>-<hex8>.klp`, `size` is
   ≤ 8 MB, and `dataVersion` is greater than the installed one (no downgrade).
3. `minAppVersionCode` ≤ this build's code; otherwise the sheet says "Update the app" and offers
   Reload.
4. The download matches `size` and `sha256`, opens with the web key, and its header, books, hymn
   counts and song count equal the manifest's. Every book is settled.
5. The import is atomic (docs/ARCHITECTURE.md §5). On any failure the old data stays.

Hymn numbers never change: user data keys on (book, number), and Android's `publish_pack.py`
refuses an update that moves or drops a (book, number).

## 5. Deploy (`.github/workflows/deploy.yml`)

Run by hand from `main`. Environment `web`: the owner approves every run.

1. Check out this repo, Kuki-Labu at the **locked commit** (docs/UPSTREAM.md), and Kuki-Labu-Data
   with the read-only `DATA_DEPLOY_KEY`.
2. Check the pin: on Kuki-Labu `main`, not behind the newest Android release in the watched paths
   (unless `allow_lag` names a decision).
3. `validate_data.py --release`, then `pack_data.py --release --require-real`.
4. `verify_published.py --channel prod --compare-bundled`: refuse data older than Android's newest
   hymn update, or the same `dataVersion` with other content.
5. Fetch the live `/pack/manifest.json`: refuse a smaller `dataVersion`; an equal one must have an
   equal `contentHash` (the pack is then reused, not resealed).
6. `publish_pack.py --channel web` seals with `web-1` and signs the manifest.
7. `npm ci && npm run build` with the web key from the environment. The key enters the bundle only
   here, split into two XOR halves; it is masked in logs and never written to the repo.
8. Keep the previous `.klp` beside the new one for one release, so a download that started before
   the deploy still finishes.
9. `wrangler pages deploy dist --project-name kuki-labu --branch main`. **No artifact upload**, no
   cache of the pack; logs show counts and hashes only.
10. Check the live site the way the app does (`tools/verify-live.mjs`, using `src/data/` code):
    signature, size, hash, opening, counts.
11. Tag `v<version>` and add the release notes from `CHANGELOG.md`.

Previews (`preview.yml`, run by hand, environment `preview`) build the app, seal the synthetic
fixture with a throw-away key into `dist/pack/` and deploy to the Pages `preview` branch,
`https://preview.kuki-labu.pages.dev/`, a different origin from production, marked noindex. The
app cannot download there (no trust config, and the origin guard), so `tools/preview-stage.mjs`
adds a preview-only script that installs the same fixture into the browser (W-130).

## 6. User data and the backup file (owned by Android)

### 6.1 Models (from Android `domain/model/Models.kt` and `user.db` version 6)

```ts
export interface Favourite      { bookId: string; number: number; addedAt: number }
export interface Viewed         { bookId: string; number: number; viewedAt: number }   // newest 100 kept
export interface Setlist        { id: number; name: string; createdAt: number; syncId: string }
export interface SetlistItem    { setlistId: number; bookId: string; number: number; position: number }
export interface Collection     { id: number; name: string; createdAt: number; syncId: string }
export interface CollectionItem { collectionId: number; bookId: string; number: number }
export interface UserChords     { bookId: string; number: number; chordPro: string; updatedAt: number }
```

### 6.2 Backup file (`src/domain/backup.ts`, the same file as Android)

```ts
export interface BackupContents {
  app: 'kuki-labu';
  format: number;            // 1 without collections, 2 with
  createdAt: number;         // epoch ms
  favourites:  { book: string; number: number; addedAt: number }[];
  history:     { book: string; number: number; viewedAt: number }[];
  setlists:    { name: string; createdAt: number; entries: { book: string; number: number }[] }[];
  chords:      { book: string; number: number; chordPro: string; updatedAt: number }[];
  settings:    Record<string, boolean | number | string>;
  collections: { name: string; createdAt: number; entries: { book: string; number: number }[] }[];
}
```

- **Encode:** pretty JSON, keys in Kotlin's order, defaults included; `format` is 2 only with
  collections. The bytes equal Android's for the same content (vector `backup.json`).
- **Parse:** over 8 MiB of characters → too large; a BOM is stripped; bad JSON or `app` ≠
  `kuki-labu` or `format` < 1 → not a backup; `format` > 2 → too new; unusable rows dropped
  (20 000 rows at most, chord text 64 KiB at most).
- **Restore adds**, never removes: favourites, collections, setlists, chords, saved themes and
  per-hymn auto-scroll times are merged. A restore makes new IDs and new `syncId`s. "Restore this
  backup?" shows the counts first.
- **Save:** a `File` named `kuki-labu-backup-YYYY-MM-DD.json` through Share (Save to Files), or a
  download. **Open:** `<input type="file" accept=".json,application/json,text/plain">`.

### 6.3 Settings (stored under Android's names)

| Type | Backed-up keys (23) |
|---|---|
| boolean (7) | `keep_screen_on`, `haptics_enabled`*, `show_solfa`, `show_chords`, `repeat_chorus_full`, `setlist_auto_advance`, `favourites_tip_dismissed` |
| int (7) | `reader_text_step`, `reader_custom_text_size_sp`, `reader_line_height_step`, `reader_background`, `auto_scroll_duration_sec`, `auto_scroll_delay_sec`, `app_text_scale_percent` |
| string (9) | `ui_style`, `theme`, `font_preset`, `per_song_auto_scroll`, `ui_variant_overrides`, `lyric_card_style`, `lyric_card_aspect`, `saved_custom_themes`, `recent_searches` |

\* Kept and round-tripped but unused on iOS, so Android → iPhone → Android loses nothing. The same
holds for the `DYNAMIC` theme value (docs/DESIGN.md §3).

Restore follows Android's `restoreBackupValues`: with no known key of the right type nothing
changes; otherwise look and reading settings reset to defaults and the backup's values apply;
`per_song_auto_scroll`, `saved_custom_themes` (≤ 12) and `recent_searches` (≤ 10) are merged; a
wrong-typed value is skipped. Android-internal settings (`imported_data_version`,
`imported_pack_key`, legacy `collections*`) do not exist on the web.

### 6.4 Durability

- The first start as a Home Screen app asks `navigator.storage.persist()` where it exists.
- Without Drive sync, the backup file is the only copy outside the phone. A **backup reminder**
  (W-10) appears quietly in Saved and Settings when there are changes and the last backup is over
  30 days old.
- Moving to another origin or phone means backup and restore; nothing moves by itself.

## 7. Keys and secrets

| Item | Kind | Lives in | Used by |
|---|---|---|---|
| `WEB_PACK_KEY_B64` | AES-256 pack key `web-1` | GitHub environment `web` of this repo | deploy: seal and build |
| `WEB_SIGNING_KEY` | ECDSA P-256 private key | environment `web` | deploy: sign the manifest |
| `web-signing.pub` | public key | Kuki-Labu `tool/keys/`, vendored to `upstream/keys/` | the app and `verify-live.mjs` |
| `DATA_DEPLOY_KEY` | read-only deploy key on Kuki-Labu-Data | environment `web` | deploy: check out the data |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Pages deploy token (Pages edit only) | environments `web` and `preview` | deploy, preview |
| fixture key | AES-256 | nowhere: made by each fixture build | CI, previews, local |

- The owner creates the keys on his own computer and pastes them into the environment; they never
  pass through chat, an issue, a log or this repo.
- Rotating `web-1` means a new key id (`web-2`), a deploy, and phones downloading the pack again;
  user data is not affected.

## 8. Protection: what sealing does and does not do

The web key is inside the JavaScript, so a determined person can open the pack. That is true of the
APK too (Android DATA.md: "obfuscation, not secrecy"), but easier on the web. Therefore:
- the pack is still sealed, so nothing ships as plain JSON and the tools stay the same;
- the owner's notice (the data belongs to the Kuki Baptist Convention; do not extract it) is in
  `/pack/hymn-decrypt-key.json` (notice only, no key), at the top of the bundle and in About;
- `noindex` everywhere (meta tag, `X-Robots-Tag`, `robots.txt` `Disallow: /`);
- the docs and decisions say plainly that this is deterrence;
- a `pages.dev` origin has no custom firewall or rate-limit rules, so there is **no rate limit** on
  `/pack/` (a consequence of the free origin, W-3).

## 9. Fixture and test data

- The fixture corpus and the golden-search set come from Kuki-Labu at the pin, fetched into
  `.upstream/` (gitignored). They are synthetic, but they pin a few short phrases Android's device
  tests quote, so this repo does not commit them.
- `tools/build-fixture-pack.mjs` runs Android's `pack_data.py` on the fixture and seals the result
  with a throw-away key; the key is injected into the fixture build only.
- Vectors are synthetic and committed (`upstream/vectors/`).

## 10. Rights

The web publishes only what Android releases publish: books whose rights status is `permission`,
`public-domain` or `owner-decision`, at proofread ≥ 1, through Android's release rule. The public
web edition is the owner's decision (W-2); About keeps Android's wording, including "Published with
credit to its publisher" for owner-decision books and the credits to KBC's printed books.

## 11. Privacy

Everything stays on the phone (IndexedDB). No accounts, cookies, analytics or third-party requests.
Cloudflare keeps ordinary access logs. The website's privacy page gets a section for the web app when
it launches.
