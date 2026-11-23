## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-expression-maps)
Done: cp1-3 (model, setExpressionMap command, inspector panel, tests, MAP)
Next action: none; live apply queued as planning/queue/2300a14b
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MX-expression-maps
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-contract
Owns: src/shared/music/ expression-map model (articulations, keyswitches, output MIDI/CC mapping); instrument-host application path only as needed; src/renderer expression-map editor/panel only; test/expression-maps*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-expression-maps.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; ARA2 (deferred); committing vendor libraries
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/expression-maps*.test.ts; round-trip map + playback fixture
Patent: none known â€” record if any

# Goal
Ship **expression maps** (map parenthetical): user-editable articulation/keyswitch maps that drive the selected instrument without a second MIDI engine. New from RELEASE-MAP (no dedicated 508xxx draft Id).

# Acceptance
- Maps undoable, additive project fields, unknown articulations preserved.
- Keyswitch/CC output deterministic in fixtures; conflict with note-repeat documented.
- Behind `musicStudio`; nothing in exposed-commands.json; no ARA dependency.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for expression maps closed.

# Checkpoints
1. Audit MX-contract + instrument MIDI path. Done when patch plan written.
2. Implement model + editor + apply path. Done when fixtures pass.
3. Typecheck + tests; MAP; commit.

# Manager rules (1.8.7 Music expansion)
- Additive only; no RT alloc/lock; no ARA/SDK commits; no GPL.
- PREP version = next after 1.8.6 (ask manager if unclear).

# Manager decisions
- Expression maps in first slice; ARA2 stays deferred even if maps look related.

## Manager notes
- Apply every must-fix item for this feature from planning/reports/MX-contract.md (approve-with-changes). Use shared ui components; run test/ui/qaUi.test.ts before finishing.
