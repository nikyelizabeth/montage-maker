# DAW-CARRY-5b: Arrangement pop-out, shared music selection, music layouts, lock evidence
Agent: claude-opus
Result: done

Journey status: musician multi-window stage works end to end (Arrangement / Music mixer / Piano roll in own windows, edits undo in the editor, shared selection with the Inspector, layouts + Remember pop-outs restore after restart, lock closes all and decoy restores none). Meters in pop-outs stay flat (documented). No passing journey stage regressed.

Full report: planning/reports/DAW-CARRY-5b.md.

Commits: 85b9bba8 (CP1 peaks design + panel-scoped invoke), aec07c2e (CP2 Arrangement body), 5c1bc04d (CP3 shared selection), a5c3b3a0 (CP4 presets/restore), e26316fa (CP5 lock/decoy/display), final commit (CP6 decisions, CP7 report/queue/STATE).

Checks (CP7): typecheck clean; full suite tests 3053, pass 3051, fail 1 — pre-existing `controls: the scan counts raw controls outside ui/...` (RenderMixDialog.tsx: 6 raw controls, allowed 4; from baa62900); `npm run build` OK.
Harness: carry5-arrangement-popout 20/20, carry5-music-selection 10/10, carry5-piano-popout 19/19, carry5-music-layouts 12/12, carry5-music-lock 12/12.

Follow-ups queued: planning/queue/3454b1-UIREVIEW-DAW-CARRY-5b.md, planning/queue/3454c-DAW-CARRY-5c-popout-meters-video-allowlist.md.
Untested: physical second monitor / live display change; macOS / Linux.
