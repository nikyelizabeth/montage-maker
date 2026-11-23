## STATE (updated 2026-11-23 by Claude)
Last commit: see git log, POST-spectral cp2 (panel + commands)
Done: cp1 audit/engine/model, cp2 panel + registry + flag, cp3 tests/typecheck/UI gate/full suite/MAP
Next action: none; render-to-file follows in queue/2400a15b-POST-spectral-render.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: POST-spectral
Release: 1.8.9
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: POST-contract
Owns: src/shared/music/spectralRepair.ts (new); native/audio-service spectral helpers only if contract requires (new files under native/audio-service/src/); src/shared/music/model.ts (+ additive spectral recipe fields only); src/renderer/src/components/music/SpectralRepair*.tsx (new); src/shared/commands.ts spectral entries; test/spectralRepair*.test.ts / native spectral fixtures; docs/spec/audio-post-spectral.md (implement against); docs/MAP.md if regenerated; planning/reports/POST-spectral.md
Must-not-touch: ADR/Foley/SFX/conform/delivery primary UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; GPL spectral libraries; committing vendor SDK trees; GPU packs without licence row
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<spectral>.test.ts; native via planning/hw.ps1 when DSP touched; full npm test + build:native before final if last A DSP commit of stage; test/ui/qaUi.test.ts before finishing (UI)
Patent: record spectral DSP notes in report; skim PATENT-CHECKLIST

# Goal
Ship **spectral repair** (NF-7 / owner 2026-11-12): offline spectral analysis + clip recipe + spectrogram UI for repair selections. Fold drafts 5179/5180 intent + queue-hold spectral-engine-waiting / 5180-spectral-ui. CPU/owned path first; GPU/vendor SDK â†’ 90-DEFERRED if licence unclear.

# Acceptance
- Spectral repair is a clip recipe (parameters + source hash); sources never modified; undoable; additive save/load.
- No RT alloc/lock/IPC/disk on audio thread; processing off callback / offline job.
- No GPL/AGPL libraries; new deps recorded in DEPENDENCIES.md; blocked path â†’ DEFERRED-FEATURES row + keep interface.
- Protected projects: temps/exports sealed.
- UI: spectrogram + selection tools; registry commands; shared tokens; keyboard alternatives; all themes; menu row preserved.
- Must pass test/ui/qaUi.test.ts before finishing.
- Nothing in exposed-commands.json.

# Done when
Targeted (+ native if DSP) tests quote real output; typecheck green; UIREVIEW may follow.

# Checkpoints
1. Audit POST-contract + licensing options. Done when proprietary-safe path named (or DEFERRED row).
2. Implement engine + recipe + spectrogram UI. Done when fixtures pass.
3. Typecheck + targeted/native + qaUi; MAP; commit; note UIREVIEW-POST-spectral.

# Manager rules (1.8.9 Audio post-production)
- Additive only; no RT alloc/lock; no GPL; no purchases; protected plaintext forbidden.
- PREP version = next after 1.8.8 (ask manager if unclear); R Depends PREP + R-release-1.8.8.

# Manager decisions
- Merge spectral-engine + spectral-ui into one Id; Model opus for DSP/native; GPU/vendor packs deferred.

## Manager notes
- Apply must-fix items for this feature from planning/reports/POST-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
