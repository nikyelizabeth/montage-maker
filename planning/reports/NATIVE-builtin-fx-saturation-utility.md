# NATIVE-builtin-fx-saturation-utility — report
Agent: claude-opus
Result: waiting

Journey: no change (no code touched).

## Why waiting
Depends not met:
- `ARCH-builtin-fx-format-v2-g4` is still queued: `planning/queue/3589b-ARCH-builtin-fx-format-v2-g4.md`.
- `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` with `Approved: yes` does not exist (planning/MANAGER-DECISIONS/ contains only G1-studio-framework.md).
- `NATIVE-builtin-fx-live-and-export-wiring` is done (planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md, Result: done).

Checkpoints 1–3 add new insert types (`saturation`, `utility`) and presets to `src/shared/audioInserts.ts` and `Dsp.h`; their parameter/serialisation layout is set by the format-v2 note (3589b), so no DSP or parameter work was started.

## Runner / manager note
This is the FOURTH builtin-fx task blocked on the same dependency (parametric-eq, dynamics-truepeak-sidechain, delay-reverb-chorus are already in queue-hold). Promote and run 3589b (and approve BUILTIN-FX-FORMAT) before any further builtin-fx DSP task; re-queue this one after it lands.

## 2nd session (2026-11-12, claude-opus)
Re-checked: `planning/queue/3589b-ARCH-builtin-fx-format-v2-g4.md` still queued, no `planning/reports/ARCH-builtin-fx-format-v2-g4*`, and `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` still missing. Result stays `waiting` (2nd time: per the 12:18 rule the runner moves this task to queue-hold). No code touched, no tests run.
Deviation: commit 0cf8a407 also picked up three files that were already staged on entry (`planning/app/checks/browser-overlay-probe.mjs`, `ux-home-customize-drag-bg.mjs`, `ux-home-project-card-previews-shots.mjs`, harness check scripts written by an earlier session). `git reset --soft` was refused in this session, so they stay in that commit. Manager: check these three files are the ones you wanted on develop.

## Entry state
`git status` was not clean on entry (runner/manager planning edits: CODEX-TASK.md, CURRENT-RULES.md, planning/app/checks/*, planning/app/shots/*, etc.). None of those were committed by this session.

Tests: none run (nothing changed). Commits: report/log only.
