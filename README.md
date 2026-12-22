<h1 align="center">Kuki Labu for iPhone</h1>

<p align="center">
  The Kuki hymn book on iPhone and iPad as a Home Screen web app: every hymn by number or by a line
  you remember, offline. The iPhone companion of the
  <a href="https://github.com/Alalkipgen/Kuki-Labu">Kuki Labu Android app</a>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-planning-lightgrey" alt="Status: planning">
  <img src="https://img.shields.io/badge/iOS-Home%20Screen%20web%20app-black" alt="iOS Home Screen web app">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-Apache--2.0-blue" alt="Code licence: Apache-2.0"></a>
</p>

> **Status:** planning. This repo holds the plan and the rules; code arrives phase by phase
> ([docs/PLAN.md](docs/PLAN.md)). The app is not public yet.

## What it will do

The same app as on Android, without the App Store:

- **Library** by book and number, **number-jump** from a keypad, Hymn of the Day.
- **Reader** with the Android looks (20 styles, 9 themes, 20 fonts), repeat marks, sol-fa, chords,
  auto-scroll and keep-awake.
- **Search** over number, title, first line, lyric lines and writer, ranked as on Android.
- **Saved:** favourites with collections, setlists with run mode, history.
- **Share** a hymn as text or as an image card.
- **Backup** to a file that the Android app can restore, and back.
- Works **offline** after one download of about 0.2 MB of hymns.

## How to install (when it launches)

1. Open **https://kuki-labu.pages.dev** in Safari (or Chrome or Edge) on the iPhone.
2. Tap **Share**, then **Add to Home Screen**.
3. Open **Kuki Labu** from the Home Screen and download the hymns once.

Inside Facebook, Messenger or other apps, open the link in Safari first: those built-in browsers
cannot add apps to the Home Screen.

## How it relates to the Android app

| | Android app | This repo |
|---|---|---|
| Repository | [Alalkipgen/Kuki-Labu](https://github.com/Alalkipgen/Kuki-Labu) | Alalkipgen/Kuki-Labu-IOS |
| Role | **source of truth** for behaviour, design, backup format and test vectors | follows a pinned Android commit ([docs/UPSTREAM.md](docs/UPSTREAM.md)) |
| Hymn data | private Kuki-Labu-Data, through Android's tools | the same data and tools, sealed for the web, served from the app's own address |

## Privacy

Everything stays on the phone. No account, no cookies, no analytics, no requests to anyone but the
app's own address. Hymn updates are checked only when you ask.

## Hymn texts

The hymn texts are **not** in this repository. They live in a private repository, and only books whose
rights are settled are published, as sealed packs with the owner's notice. The data belongs to the
Kuki Baptist Convention; do not extract it.

## Documents

| Read | For |
|---|---|
| [AGENTS.md](AGENTS.md) | rules for anyone (or any agent) changing this repo |
| [docs/UPSTREAM.md](docs/UPSTREAM.md) | what the Android repo owns; the pin; how test vectors stay in sync |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | how the web app fits together; storage, search, offline, tests and CI |
| [docs/DESIGN.md](docs/DESIGN.md) | screens, tokens, fonts, reader, share card, iOS specifics, feature names |
| [docs/INSTALL-GUIDE.md](docs/INSTALL-GUIDE.md) | draft install copy, browser steps and illustration |
| [docs/DATA.md](docs/DATA.md) | the web channel, the pack, user data and backups, keys and secrets, deploy |
| [docs/DECISIONS.md](docs/DECISIONS.md) | every decision, numbered W-n and dated |
| [docs/PLAN.md](docs/PLAN.md) | the final plan: phases, PRs, QA, budgets, risks |
| [docs/AUDIT.md](docs/AUDIT.md) | phase verification and fail-closed checks |
| [CHANGELOG.md](CHANGELOG.md) | what changed in each version |

## Build from source

The app scaffold arrives in Phase 1. For the current upstream sync (Node 24 and Git):

```sh
npm run check
npm run upstream:fetch
```

This fetches the synthetic fixture into gitignored `.upstream/`; no secret is needed. See
[docs/UPSTREAM.md](docs/UPSTREAM.md) for the pin and bump procedure.

## Licence

The **code** is Apache-2.0 ([LICENSE](LICENSE)), like the Android app it ports. The fonts are
SIL OFL 1.1. The **hymn texts** are not covered by the code licence and are not in this repository.
