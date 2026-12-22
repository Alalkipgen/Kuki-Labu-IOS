# Source audit

`node tools/audit-source.mjs` applies conservative lexical checks to current source files: unsafe
HTML, domain Unicode decomposition and globals, domain/UI import boundaries, network APIs,
user-agent detection, dynamic code and unresolved markers. Unreadable source and symlinks fail.
Tests exercise the individual rules with synthetic snippets.

This guard currently prohibits **all** source networking. Before adding hymn updates or a service
worker, implement and test a same-origin-only rule for those exact files; do not disable the guard.
The check does not yet establish UI-string generation, full Svelte-aware semantic analysis, IndexedDB
transaction safety or signature verification. The phase audit must keep those as not applicable
until reached, then fail closed until their real verification exists.
