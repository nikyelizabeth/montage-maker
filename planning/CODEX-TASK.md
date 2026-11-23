## STATE (updated 2026-11-23 by claude)
Last commit: see git log (LP-replay)
Done: 1 reuse map, 2 adapter + panel + pad hook, 3 typecheck + tests
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LP-replay
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-contract
Owns: src/shared/live/ replay adapter (new thin); src/main/ Live hooks reading CaptureRing only (extend captureController/live IPC â€” **never** a second ring); src/renderer/src/components/live/ replay controls only; test/live-replay*.test.ts; docs/MAP.md if regenerated; planning/reports/LP-replay.md
Must-not-touch: captions/switch/graphics/soundboard/guests UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; re-implementing CaptureRing; plaintext buffers
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-replay*.test.ts (+ existing capture-markers-replay / captureRing tests if touched); fixtures: wraparound within one segment, save-last keeps output+recipe, kill/lock no plaintext, Live Stop clears preview
Patent: none

# Goal
Ship **instant replay** as a **Live adapter** on the shared encrypted CaptureRing (SF-21 / CAP-markers-replay). Fold P-replay-ring/save Live-facing acceptance only â€” Capture-facing ring/save already shipped; **do not** add a second buffer.

# Acceptance
- Live UI can preview/save last N via CaptureRing APIs; budgets match CAP limits.
- Protected segments stay encrypted; decoy isolation; no shared-cache plaintext.
- Behind `liveStudio`; pad/hotkey hooks may call the same commands; nothing in exposed-commands.json.

# Done when
Targeted tests + typecheck green; CAP report Depends note satisfied.

# Checkpoints
1. Diff CAP-markers-replay + CaptureRing vs Live IPC. Done when reuse map explicit.
2. Implement thin adapter + Live controls. Done when fixtures pass.
3. Typecheck + tests; commit.

# Manager rules (1.8.6 Live Studio pro)
- Never second ring; protected plaintext forbidden; PREP asks manager if version unclear.

# Manager decisions
- Ring/save Capture acceptance = shipped; this Id is Live adapter only.
