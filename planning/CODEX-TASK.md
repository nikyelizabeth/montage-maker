# Task

Status: done
Id: MX-tempo-ramps
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-contract
Owns: src/shared/music/ tempo-ramp editor ops (extend existing TempoEvent.ramp; no second integrator); audio/MIDI follow scheduling tests; src/renderer tempo-track ramp UI only; test/tempo-ramps*.test.ts / timebase ramp fixtures; docs/MAP.md if regenerated; planning/reports/MX-tempo-ramps.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; replacing timebase.ts ramp math with a fork; video absolute-anchor breakage
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/tempo-ramps*.test.ts test/*timebase*.test.ts (as applicable); quote sample-tolerance assertions
Patent: none

# Goal
Complete **tempo ramps** (MS-11): editor for smooth BPM curves, audio/MIDI following, keep canonical ramp tolerance (Â±1 sample documented). Fold draft 508040 / hold 5100e. **Reuse** `TempoEvent.ramp` â€” never a second tempo integrator.

# Acceptance
- Ramp create/edit/undo/save/reopen; audio and MIDI clips follow within documented tolerance.
- Absolute video anchor stability preserved for Combined/Music Video.
- Behind `musicStudio`; nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for tempo ramps closed.

# Checkpoints
1. Audit MX-contract + timebase TempoMap. Done when gap list written.
2. Implement editor + follow wiring. Done when tolerance fixtures pass.
3. Typecheck + tests; MAP; commit.

# Manager rules (1.8.7 Music expansion)
- Additive only; extend existing ramp math; no RT alloc/lock.
- PREP version = next after 1.8.6 (ask manager if unclear).

# Manager decisions
- Partial shipped ramp math = verify+UI/follow, not greenfield rewrite.

## Manager notes
- Apply every must-fix item for this feature from planning/reports/MX-contract.md (approve-with-changes). Use shared ui components; run test/ui/qaUi.test.ts before finishing.
