# CODEX-REPORT: UX-export-normal-and-advanced-build

Agent: claude-opus
Result: done (UI review 3511c1-UIREVIEW-UX-export-normal-and-advanced-build already queued)

Journey status: export journeys (Video export, Music mix, Music Video export) unchanged end to end: same entry points, same ExportRequest / audio RenderRequest (test/exportMusicRoute proves every Music goal sends the old dialog's request), same presets and defaults. Music harness journeys now click Advanced before driving the mix controls.

Full report: planning/reports/UX-export-normal-and-advanced-build.md (difference table, side-by-sides in planning/reports/fidelity/export-*.png).

Summary: one Export window with a Normal | Advanced switch in the header (same place in both views, remembered in app setting exportView, Quick opens Normal). Normal: goal cards (shared ChoiceCards), Where / Size / Quality, live summary + Why this?, Custom settings + Reset, not-offered reasons + re-test, Same as last time, My presets; a pick is one undo step "Export settings". Advanced: sectioned controls + read-only technical summary; not-built controls never rendered. "Mix as audio file" is the Music view of the same window (Audio only / Stems / Mix). SIGNOFF notes a-d addressed.

Tests: full suite 3726 / 3723 pass / 0 fail / 3 skipped; typecheck clean; build ok; lint:boundaries ratchet ok; MAP regenerated; harness ux-export-normal-advanced 22/22 at 1366x768 and 1920x1080 (84 shots, 7 themes).
