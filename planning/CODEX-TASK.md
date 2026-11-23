## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-clip-launcher cp1-3)
Done: model + schedule + setLauncher + Session grid UI; typecheck, 13 launcher tests, 138 gate tests pass
Next action: none here; export-through-graph and live launch are queued as 2300a13b-MX-clip-launcher-playback
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MX-clip-launcher
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-contract
Owns: src/shared/music/ clip-launcher model (scenes/slots, quantized launch, follow actions first slice); native/session scheduling hooks only as needed on existing timebase; src/renderer Music clip-launcher view only; test/clip-launcher*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-clip-launcher.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; Ableton Link GPL; second clock; launcher record-to-arrangement (deferred); hardware settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/clip-launcher*.test.ts; deterministic launch/export fixtures; native via hw.ps1 if scheduling touched
Patent: none known â€” record if any

# Goal
Ship a **first useful clip launcher** (MS-2 slice): scene/slot grid, quantized launch, follow actions, crash-safe slot state, deterministic export of launched arrangement material. Fold drafts 508024â€“508025 + 508028 / hold 5099gâ€“h + 5099k. **Not** in this Id: record-into-arrangement depth (508026â€“508027 â†’ 90-DEFERRED).

# Acceptance
- Same timebase as arrangement (no second clock); undo/save/reopen; protected encryption.
- Quantize/follow behaviour fixture-tested; honest empty/error states.
- Behind `musicStudio`; nothing in exposed-commands.json; no Ableton Link GPL code.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for launcher first slice closed.

# Checkpoints
1. Audit MX-contract + transport/timebase. Done when patch plan written.
2. Implement model + schedule + UI. Done when acceptance fixtures pass.
3. Typecheck + tests; MAP; commit.

# Manager rules (1.8.7 Music expansion)
- Additive only; no RT alloc/lock; no GPL Link; OWNER-PRESENT for real MIDI controllers if used.
- PREP version = next after 1.8.6 (ask manager if unclear).

# Manager decisions
- Merge launcher-model/schedule/ui; defer record/arrangement to 1.8.7b.

## Manager notes
- Apply every must-fix item for this feature from planning/reports/MX-contract.md (approve-with-changes). Use shared ui components; run test/ui/qaUi.test.ts before finishing.
