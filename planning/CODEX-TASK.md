## STATE (updated 2026-11-23 by Claude)
Last commit: MX-midi-fx-ui: MidiFxPanel + setTrackMidiFx (see git log)
Done: cp1-3 all: pure devices (aa023ed11), MidiFxPanel mounted in MusicInspector, test/midi-fx-ui.test.tsx, qaUi set 113/113, full npm test 7449 cases 0 fail, MAP regenerated; native live path not needed (planner/snapshot only)
Next action: none (task done); optional native live MIDI FX reader = separate hw.ps1 task
Failing: none
Files in progress (uncommitted): none of mine (tree has unrelated baseline/styles.css/nodeEdit.ts changes from others; not committed)

# Task

Status: done
Id: MX-midi-fx
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-contract
Owns: src/shared/music/ MIDI FX devices (note echo, chord generator, randomizer, velocity curve, note length) + rack chaining on existing note-repeat/arp; native MIDI FX path only as needed; src/renderer MIDI FX strip/panel only; test/midi-fx*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-midi-fx.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; replacing note-repeat as greenfield; RT alloc/lock
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/midi-fx*.test.ts; seeded MIDI fixtures exact; native via hw.ps1 if engine path touched
Patent: none known â€” record if any

# Goal
Ship **MIDI FX rack** (MS-7): note echo, chord generator, randomizer, velocity curve, note length **plus** existing arpeggiator/note-repeat. Fold draft 508009 / hold 5090.

# Acceptance
- Exact seeded MIDI fixtures (deterministic); bypass/order/undo; additive project fields.
- Does not allocate/lock on the audio thread; host-timer fallback remains honest when engine path inactive.
- Behind `musicStudio`; nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for MIDI FX closed.

# Checkpoints
1. Audit MX-contract + noteRepeat + piano-roll transforms. Done when patch plan written.
2. Implement devices + chain UI. Done when seeded fixtures pass.
3. Typecheck + tests; MAP; commit.

# Manager rules (1.8.7 Music expansion)
- Additive only; no RT alloc/lock; reuse note-repeat; no GPL.
- PREP version = next after 1.8.6 (ask manager if unclear).

# Manager decisions
- Extend arp/note-repeat; do not re-queue DAW-D note-repeat as greenfield.

## Manager notes
- Apply every must-fix item for this feature from planning/reports/MX-contract.md (approve-with-changes). Use shared ui components; run test/ui/qaUi.test.ts before finishing.
