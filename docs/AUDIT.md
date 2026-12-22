# Phase audit

Run `node tools/audit-pwa.mjs --phase N` after each phase. A nonzero exit blocks the next phase.
Future features say `not applicable yet`; a required verification without an implementation fails,
not passes. The initial harness is intentionally incomplete and must be expanded with real checks as
features arrive. The tracked-path check is not a complete content or secret scan.

Phase 0 still needs pinned vectors with complete runners, an independently checked search spike,
actual floor-device evidence and a defensible corpus/secret content check. Device results cannot be
inferred from a desktop browser. Production credentials and live deployment are deferred (W-16).
Do not replace a failed check with a marker file, a stub, a skipped test or a fabricated device result.

## Tracked-content scan

Run `node tools/scan-tracked.mjs`. It scans tracked paths, working-tree bytes and Git index bytes
for restricted real-data paths, private-key headers and common token formats or credential
assignments. It reports paths and categories, never matched values, and refuses unreadable files or
tracked symlinks. Tests use synthetic patterns, never actual secrets or lyrics.

This is a pattern-based guard, not proof that every possible secret or real lyric is absent; it
does not scan untracked files or Git history. Never add real hymn data or secrets in the first place.
