# NATIVE-builtin-fx-delay-reverb-chorus — report
Agent: claude-opus
Result: waiting

Journey: no change (no code touched).

## Why waiting
Depends not met:
- `ARCH-builtin-fx-format-v2-g4` is still queued: `planning/queue/3589b-ARCH-builtin-fx-format-v2-g4.md`.
- `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` with `Approved: yes` does not exist (planning/MANAGER-DECISIONS/ contains only G1-studio-framework.md).
- `NATIVE-builtin-fx-live-and-export-wiring` is done (report planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md).

Checkpoints 1–4 append parameters to `src/shared/audioInserts.ts` (delay sync, reverb params) and add a new `modulation` type plus presets; their layout is decided by the format-v2 note (3589b), so no DSP or parameter work was started.

## Runner / manager note
This is the THIRD builtin-fx task blocked on the same dependency (parametric-eq and dynamics-truepeak-sidechain are already in queue-hold). 3589b must be promoted and run (and BUILTIN-FX-FORMAT approved) before any of 3589c/d/e. Re-queue this task after it lands.

## Entry state
`git status` was not clean on entry (runner/manager planning edits: CODEX-TASK.md, CURRENT-RULES.md, planning/app/checks/*, planning/app/shots/*, etc.). None of those were committed by this session.

Tests: none run (nothing changed). Commits: report/log only.
