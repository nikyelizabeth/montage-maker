## STATE (updated 2026-11-23 by Claude)
Last commit: (this commit) MX-midi-fx cp1+2a: pure midiFx devices + setMidiFx command
Done: cp1 audit (patch plan = reports/MX-midi-fx.md); cp2a pure devices/planner/snapshot/validator (src/shared/music/midiFx.ts), `track.midiFx` + `setMidiFx` command, test/midi-fx.test.ts 9/9
Next action: build the MIDI FX strip/panel (renderer, shared ui components, modelled on RackPanel.tsx + musicEdits.ts setRack helper), then run the qaUi test set from AGENT-PROMPT item 8; native live path only if needed (queue file 2300a12b-MX-midi-fx-ui.md)
Failing: none
Files in progress (uncommitted): none of mine (tree has unrelated baseline/styles.css/nodeEdit.ts changes from others; not committed)

# Task

Status: ready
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
