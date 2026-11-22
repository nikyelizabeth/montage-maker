## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (IN-proxies binding module + tests)
Done: checkpoints 1-3 for the binding module (pure logic, proxies.ts record/read hooks, 5 tests, typecheck)
Next action: wire recordProxyBinding into the prepare step once offload hash/reel/TC reach it (follow-up 1900a12b).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: IN-proxies
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IN-sync
Owns: src/main/proxies.ts (additive binding fields/hooks only); src/main/library/prepare.ts proxy step hooks as needed; src/shared/ingest/ proxy metadata types; test/ingest-proxies.test.ts; planning/reports/IN-proxies.md
Must-not-touch: rewriting entire proxy encoder stack without cause; CE interchange; CF-conform apply UI; docs/help (lane B); docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-proxies.test.ts; full suite before final if last A feature of stage
Patent: none

# Goal
Extend existing preview/library proxies so post-offload proxies carry **source hash + reel/TC metadata** needed for offline-to-online conform (old 4899). Reuse `prepareProxy` / jobs â€” never invent a second proxy pipeline.

# Acceptance
- Proxies link back to originals via content hash / reel / TC; rename of proxy file does not lose binding.
- Protected projects: proxy caches follow encryption rules; never plaintext derived media on shared cache.
- Tests cover missing original, hash mismatch, and prepare-after-offload path.

# Done when
Targeted tests quote real output; typecheck green; ledger gap for ingest proxies closed.

# Checkpoints
1. Audit IX-contract + proxies.ts + prepare.ts. Done when additive Owns confirmed.
2. Implement binding + tests. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Keep â†’ 1900a12 from 4899; reuse proxies.ts â€” deepen, donâ€™t replace.
