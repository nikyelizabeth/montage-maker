## STATE (updated 2026-11-09 by claude-opus)
Last commit: 22b74546 still waiting on 3462h (session 3); session 4 also waiting
Done: none (Result: waiting — Depends 3462h QA-all-themes-sweep-now is still Status: ready in planning/queue, re-checked 2026-11-09 session 4; 3462g has no queue file, so 3462h looks runnable; runner keeps promoting this task ahead of 3462h)
Next action: once 3462h is done, start step 1 (combined-e2e-journey.mjs harness: music project with audio + MIDI tracks).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: QA-combined-project-end-to-end-journey
Release: 1.6.9
Lane: A
Size: medium
Depends: 3462h (after the theme sweep; not during RT soaks)
Owns: planning/app/checks/combined-e2e-journey.mjs (new), test/combinedJourney.test.ts (new), scripts/journeys.mjs (register only), planning/reports, docs/benchmarks (results section)
Must-not-touch: product code (test + report only; failures become numbered follow-up files, not silent fixes)

# Goal
Owner 2026-11-09 15:38 (north-star gate: prove Combined projects before any large implementation phase). Run ONE demanding, realistic end-to-end journey in the real app (driven harness, like daw-d18-journey) and report each step PASS / PARTIAL / NOT AVAILABLE YET / FAIL with evidence (screenshots, hashes, logs):
1. Create a music project with several audio + MIDI tracks.
2. Add video clips, effects and beat-synchronised transitions/cuts.
3. Change tempo â†’ verify beat-anchored video events move and absolute-anchored ones don't.
4. Save, close, reopen â†’ no lost state (compare project snapshots).
5. Undo/redo across music AND video edits (order, atomicity, no half-updated state).
6. Export â†’ verify A/V sync (measured offset â‰¤ 1 frame, click/flash test) and intended output.
7. Simulate a recoverable subsystem failure (kill the audio service mid-session; kill a render) â†’ project not corrupted, session recovers, other studio keeps working.
Do not install anything. Where a capability doesn't exist yet, say so plainly (that is a finding, not a failure of the test). Results go to the readiness report (3514q) and the 1.6.9 review. Anything broken â†’ numbered follow-up before 3496; missing capabilities â†’ recommendations only.

## Reference production (owner 2026-11-09 15:57)
This journey becomes Mirage's growing REFERENCE PRODUCTION (kept in planning/app/checks, re-run every release): Create â†’ Connect â†’ Modify (tempo, anchors) â†’ Preserve (save/reopen/migrate) â†’ Control (transactional cross-studio op + undo/redo) â†’ Render (headless when available; deterministic reference output) â†’ Recover (interrupt export, restart a component) â†’ Replay (later). Add adverse conditions where feasible now: missing file, interrupted export, bad plugin state (when plugins exist), frame-rate change, tempo change, device disconnect, process crash. Record performance on this PC: project load time, startup, render time, memory, audio deadline misses.
