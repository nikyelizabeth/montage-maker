# FIX-UX-DAW-CARRY-5b-review: Inspector inset, pop-out note selection above the fold, arrangement pop-out evidence
Agent: claude-opus
Result: done

Journey status: music pop-out journey (arrangement / piano roll in own window → select/edit → Undo → Dock back) still complete: carry5-arrangement-popout 20/20, carry5-music-selection 10/10 re-run after the change.

Full report: planning/reports/FIX-UX-DAW-CARRY-5b-review.md. Commit 7f73a6ad (+ report commit).
- M1 fixed: Music Inspector body inset 8 px (`--space-4`, new musicInspector.css), same as the lower-panel tab row.
- M2 fixed: MIDI notes header reads "1 note selected · pitch C4 (60) · velocity 100"; a new selection scrolls only the lower panel once to that section; readable at 1366x768.
- M3 done: carry5b-fix-shots.mjs 17/17 — arrangement pop-out + placeholder in Mirage/Light/HC, 125/150 %, 1280x800. Found + fixed: Light-theme waveform ink invisible (now dark shade of the track tint, redraws on theme change).
- Low F6: tooltip on the "1.1" corner label. F11 (shared InspectorShell, outside Owns) and X6 (no bring-to-front command to reuse) not done.

Tests: typecheck clean; build OK; full suite 1 failure = pre-existing qaUi RenderMixDialog allowlist (`6 raw controls, allowed 4`); docs:map regenerated.
Side-by-sides: planning/reports/fidelity/FIX-UX-DAW-CARRY-5b-review-{inspector,arrangement-light}.png.
Follow-up queued: planning/queue/3454b1b-UIREVIEW-DAW-CARRY-5b-review2.md.
Dirty on entry (not committed by me): planning/CODEX-TASK.md and many runner/manager planning files (queue deletions, shots, CURRENT-RULES, ADR, checks/lib/fresh.mjs).
