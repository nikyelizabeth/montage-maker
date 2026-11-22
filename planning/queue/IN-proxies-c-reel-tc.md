Status: queued
Id: IN-proxies-c
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: IN-proxies-b
Owns: src/shared/library.ts (additive optional Asset fields reel/tcStart only); src/main/library/prepare.ts (readDetails); src/main/probe or probeMedia module (tags only); src/shared/ingest/proxyBinding.ts; test/ingest-proxies.test.ts; planning/reports/IN-proxies-c.md
Must-not-touch: rewriting prepareProxy or encoders; CE interchange; CF-conform apply UI; docs/help; stable data; runner
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-proxies.test.ts
Patent: none

# Goal
IN-proxies-b binds proxies by content hash only. Capture reel and start timecode so the binding carries them.

# Checkpoints
1. Read probeMedia and add reel (`reel_name` tag, else none) and start TC (`timecode` tag, validated HH:MM:SS:FF / ;FF) to its result. Done when a pure parse test covers present/absent/malformed tags.
2. Add optional `reel?` / `tcStart?` to `Asset` (additive; older indexes omit them; stored inside the domain index, so encrypted when the domain is) and fill them in `readDetails` for plain and protected assets alike. Done when the existing library tests still pass.
3. `bindingMetaFor` already forwards them; test prepare-side values reach the binding. typecheck + targeted tests; commit.

# Manager decisions already made
- Offload-folder reel (organisedPath parent) is NOT used as the reel name: only camera metadata, never guessed.
- Protected assets keep reel/TC only inside their encrypted index; recordProxyBinding keeps refusing protected paths.
