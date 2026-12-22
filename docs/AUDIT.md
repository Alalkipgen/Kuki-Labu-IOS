# Phase audit

Run `node tools/audit-pwa.mjs --phase N` after each phase. A nonzero exit blocks the next phase.
Future features say `not applicable yet`; a required verification without an implementation fails,
not passes. The initial harness is intentionally incomplete and must be expanded with real checks as
features arrive. The tracked-path check is not a complete content or secret scan.

Phase 0 still needs pinned vectors with complete runners, an independently checked search spike,
actual floor-device evidence and a defensible corpus/secret content check. Device results cannot be
inferred from a desktop browser. Production credentials and live deployment are deferred (W-16).
Do not replace a failed check with a marker file, a stub, a skipped test or a fabricated device result.
