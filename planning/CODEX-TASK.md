## STATE (updated 2026-11-23 by claude)
Last commit: see CODEX-LOG.md MX-racks line
Done: cp1 audit, cp2 pure model + setRack command + tests (src/shared/music/rack.ts, test/music-racks.test.ts)
Next action: run planning/queue/2300a11b-MX-racksb-runtime-ui.md (native snapshot wiring, rack UI, proofs)
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: MX-racks
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-contract
Owns: src/shared/music/ rack model (new pure: layers, key/velocity splits, macros, voice caps); native SourceHost / instrument rack runtime wiring only as needed; src/renderer Music rack UI only; test/music-racks*.test.ts; docs/MAP.md if regenerated; planning/reports/MX-racks.md
Must-not-touch: clip-launcher/expression/tempo/effects-editor files owned by other MX-*; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second instrument host process; RT alloc/lock; committing plugin SDKs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts; native via planning/hw.ps1 when host touched; full npm test + build:native before final if last A native commit of stage
Patent: record in report

# Goal
Ship **instrument/FX racks** (MS-6): layers, key/velocity boundary zones, macros, capped voices, persisted undo. Fold drafts 508007â€“508008 + rack half of 508010.

# Acceptance
- Rack graph undoable; unknown future fields preserved; voice cap enforced under overload (honest freeze/drop policy documented).
- Preview/export agree; protected projects encrypt rack state; additive format only.
- Behind `musicStudio`; plugins remain sandboxed/out-of-process; nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for racks closed.

# Checkpoints
1. Audit MX-contract + SourceHost + music model. Done when patch plan written.
2. Implement model + runtime + UI. Done when acceptance fixtures pass.
3. Typecheck + tests; MAP; commit.

# Manager rules (1.8.7 Music expansion)
- Additive only; no RT alloc/lock; no GPL/SDK commits; OWNER-PRESENT for real controllers if MIDI-learn claimed.
- PREP version = next after 1.8.6 (ask manager if unclear).

# Manager decisions
- Merge racks-model + racks-runtime into one Id; UIREVIEW shared with effects pack (UIREVIEW-MX-effects-racks).

## Manager notes
- Apply every must-fix item for this feature from planning/reports/MX-contract.md (approve-with-changes). Use shared ui components; run test/ui/qaUi.test.ts before finishing.
