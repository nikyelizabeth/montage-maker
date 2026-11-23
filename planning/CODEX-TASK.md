## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (AU-montage-core)
Done: checkpoints 1-3 (autoMontage.ts + test, MAP regenerated)
Next action: none for this task; AU-montage-UI consumes it.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: AU-montage-core
Release: 1.8.5
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-contract
Owns: src/shared/montage/autoMontage*.ts (new pure score/plan/EDL); extend src/shared/assistant/montagePlan.ts and src/shared/montage/cutToBeat.ts only as needed; src/main/ analysis/job hooks if required (reuse existing analysis cache â€” never a second cache); test/autoMontage*.test.ts (+ cutToBeat/montagePlan tests if touched); docs/MAP.md if regenerated; planning/reports/AU-montage-core.md
Must-not-touch: renderer Auto Montage UI (AU-montage-UI); mix-tools/quantize/creative/ai-music; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; forking a second beat or mix engine
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/autoMontage*.test.ts (+ existing cutToBeat/montagePlan tests if touched); fixtures: fixed-seed deterministic EDL, keep/exclude, target length, protected refuse; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **pure Auto Montage core** (NF-1): score shots (sharpness/exposure/motion/shake/subjects/audio events/duplicates as available), pick moments, cut to beats/sections using existing beat/tempo analysis + cutToBeat, produce an ordinary editable timeline + explainable EDL, regenerate/keep/exclude ops. Fold old 5023/5024 + K7 leftover analysis (5004/5005). Extend montagePlan/cutToBeat â€” never a black-box second editor.

# Acceptance
- Deterministic output for a fixed seed; EDL explains why each clip was chosen; full undo via ops registry.
- Result is ordinary timeline clips (user can edit after); regenerate / keep this clip / exclude / more-less-of-X as undoable ops.
- Reuses cut-to-beat + tempo/beat sources; video-only projects never start audio service.
- Protected: analysis + plans sealed; no plaintext/shared cache; decoy isolation.
- Unknown fields round-trip; old projects without auto-montage open unchanged.
- README + MAP: public interface, allowed deps (no Electron/React in pure core).

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for score/plan/EDL closed.

# Checkpoints
1. Audit AU-contract + cutToBeat/montagePlan/analysis. Done when patch plan written.
2. Implement score + plan + EDL + ops. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; MAP/README; commit.

# Manager rules (1.8.5 Audio + Auto Montage)
- Additive project fields only; protected plaintext forbidden; AI opt-in if any model used; no GPL/paid; RT never waits; nothing in exposed-commands.json.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.
- OWNER-PRESENT for real-device audio.

# Manager decisions
- Merge NF1-score + NF1-timeline core + K7 analysis leftovers; UI stays in AU-montage-UI.
- Prefer local heuristics first; optional AI refine only through existing project-actions path with opt-in.
