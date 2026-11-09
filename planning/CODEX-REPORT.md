# DAW-CARRY-5: detached music panels (mixer + piano roll done; arrangement, shared selection, presets -> 3454b)
Agent: claude-opus
Result: partial

Journey status: no music stage regressed. New: Music mixer and Piano roll can be moved into their own windows (Window menu), edited there (one undo history with the main window) and docked back.

Commits: 8369f03d (per-panel intent allowlist: main tags the panel, editor refuses non-music writes from music pop-outs), dfc495db (Music mixer pop-out), b65e7cab (Piano roll pop-out).

Tests: typecheck clean; focused 42/42, 60/60, 93/93; harness carry5-music-popout 11/11, carry5-piano-popout 14/14 (incl. end-to-end refusal of a render-settings intent from the piano-roll window), codex-music-visibility 8/8. Full suite: 1 failure, pre-existing from baa62900 (qaUi raw-controls allowlist, RenderMixDialog.tsx 6 > 4); not touched here.

Screenshots: planning/app/shots/carry5-*.png; help images docs/help/music/images/mixer-own-window.png, piano-roll-own-window.png.

Follow-ups: planning/queue/34541-UIREVIEW-DAW-CARRY-5.md (UI review), planning/queue/3454b-DAW-CARRY-5b-arrangement-popout-shared-selection-layouts.md (Arrangement pop-out with peaks design + senior review, shared selection, presets/restore, lock/decoy/display evidence, meters, video-panel allowlist). Original text: planning/roadmap/tasks/DAW-CARRY-5-original.md.

Full report: planning/reports/DAW-CARRY-5.md
