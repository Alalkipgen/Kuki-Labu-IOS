# Search spike: fixture BM25

This throw-away Node-only experiment is not part of the shipped app. It builds **only** the pinned
synthetic fixture and compares a hand-written trigram BM25 scorer with local SQLite FTS5 and the
fixture golden set. It forces the fixture data root, refuses a non-fixture manifest, keeps the pack
inside gitignored `.upstream/`, and prints counts only. It never reads real hymn data.

Run after `npm run upstream:fetch`:

```sh
npm run spike:search
```

## Initial result

At Android commit `3e239c7fff33e534230c3486d12ead8676db9193`, Node 24 and the local SQLite FTS5
engine: 755 synthetic entries, 72 golden queries; candidate sets 72/72, SQLite top-3 72/72,
fixture golden top-3 72/72. The command exits nonzero on any mismatch. This is evidence for the
fixture only, not a claim about the real corpus, every possible query, browser performance or
on-device Android SQLite. No production search implementation or new stack decision follows from
this spike alone.

The normalization port has a separate unresolved Unicode-version parity issue:
[Android Normalize issue #262](https://github.com/Alalkipgen/Kuki-Labu/issues/262). The spike must
be rerun after that issue is fixed and on the phase's real-device matrix.
