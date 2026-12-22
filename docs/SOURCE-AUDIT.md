# Source audit

`node tools/audit-source.mjs` applies conservative source checks to current source files: unsafe
HTML, domain Unicode decomposition and globals, domain/UI import boundaries, network APIs,
user-agent detection, dynamic code and unresolved markers. Dynamic calls are parsed with the TypeScript AST for TS/JS, avoiding false positives from string literals; Svelte remains lexically checked. Unreadable source and symlinks fail.
Tests exercise the individual rules with synthetic snippets.

This guard currently prohibits **all** source networking. Before adding hymn updates or a service
worker, implement and test a same-origin-only rule for those exact files; do not disable the guard.
The check does not yet establish full Svelte-aware semantic analysis, IndexedDB
transaction safety or signature verification. The phase audit must keep those as not applicable
until reached, then fail closed until their real verification exists.

## Domain AST audit

`node tools/audit-domain-ast.mjs` parses TypeScript and JavaScript domain files using the pinned
TypeScript compiler. It rejects unparseable or unsupported files, platform globals, dynamic imports
and calls, prototype access, normalization methods, and imports outside domain/models. It detects
syntactic escapes that a lexical-only guard can miss. It is a conservative guard, not a proof of
all possible program behavior; Svelte/UI semantic checking remains separate and fail-closed.
