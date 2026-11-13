# NATIVE-builtin-fx-parametric-eq — report

Agent: claude-opus
Result: waiting

## Journey status
No change (no code touched).

## Why waiting
`Depends:` names two items; one is not met:
- NATIVE-builtin-fx-live-and-export-wiring — done (a3088a32).
- ARCH-builtin-fx-format-v2-g4 — NOT done: `planning/queue/3589b-ARCH-builtin-fx-format-v2-g4.md` is still `Status: queued`, and `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` (which must say `Approved: yes`) does not exist (only G1-studio-framework.md is in that folder).

The parameter-count decision in this task (8 bands with packed on/off+shape vs 6 bands, "per the approved format note") and checkpoint 2 (table appended per the approved format note) both depend on that note, so starting the DSP now would risk rework of the stored format.

## Manager note
The runner promoted 3589c ahead of 3589b; 3589b should run first (its own Depends, PLAN-DAW-built-in-effects, is done: 86088417).

## Session 2 (2026-11-12, claude-opus)
Re-checked: `planning/queue/3589b-ARCH-builtin-fx-format-v2-g4.md` still `Status: queued` (Depends PLAN-DAW-built-in-effects, done); `planning/MANAGER-DECISIONS/` still holds only G1-studio-framework.md. Still waiting. This is the second waiting on this task, so per the manager rule (2026-11-10 12:18) the runner should move it to queue-hold and re-queue it after 3589b lands. Recommendation: run 3589b next.

## Commits
None for code. STATE + report + log line only.

## Tests
None run (nothing changed).

## Not done
All checkpoints 1-5 (unchanged task text; continue after 3589b + approval).
