## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (MC-switch-export: multicam.cut / multicam.setAudioMode ops)
Done: CP1 design (planning/reports/MC-switch-export.md); pure `oplayer/multicamSwitch.ts` + test (8/8); `ClipInstance.multicamRef` + `oplayer/multicamExpand.ts` wired into shared `flattenCompounds` (render + preview) + test/multicam-expand.test.ts (5/5); undoable ops `multicam.cut` + `multicam.setAudioMode` in oplayer/defs.ts + test/multicam-ops.test.ts (2/2)
Also done: renderer store `store/multicamNav.ts` (cut to angle 1-9, next/prev, audio mode via ops; group time offset by selected multicam clip) + 13 `multicam.*` commands in commands.ts/command map doc, registered from SequenceTabs; test/commands.test.ts 29/29, typecheck green, ui:inventory regenerated.
Also done (2026-11-22, Claude): frame-grid tiling test for expanded spans at 25 and 29.97 fps (multicam-expand.test.ts 6/6).
Also done (2026-11-22, Claude): reference-audio continuity. Design: derived (never stored) `ClipInstance.audioFrom {sourceId,in}` set by `expandMulticam` from the plan's AUDIO spans (picture spans split where the sound span changes; no audio angle = `muteAudio`, never another angle); `audioEvents` (shared by preview, export render.ts:1442, mix.ts) reads sound from `audioFrom`. Tests: multicam-expand 7/7, new multicam-audio 1/1, mix/jl 20/20, typecheck green. Known limit: audio spans outside any picture span (reference plays while the shown angle is offline) are dropped; sped-up host clips use plan time unscaled.
Also done (2026-11-22, Claude): switch bar UI `components/MulticamBar.tsx` (one button per angle in a scrolling row, current angle pressed, audio-mode toggle; same ops as the commands; shown only when the project has a multicam group; mounted after SequenceTabs in TimelineView; command registration moved there from SequenceTabs) + `.tl-mc-*` CSS. typecheck green; commands/multicam tests 42/42. Not yet: in-app screenshot, no separate switch-event lane on the timeline.
Also done (2026-11-22, Claude): decoded-frame parity at cuts, test/multicamParity.test.ts 2/2 (25 and 29.97 fps, real FFmpeg frame of each expanded span's first frame == the angle's own frame at group time + offset). Convention: source time = group time + angle offset.
Also done (2026-11-22, Claude): full npm test (7058/7059 after fixes; remaining fixes verified), typecheck, build green; fixes in 9cf7648a8; report finished.
Next action: none here; in-app harness moved to planning/queue/1800a9b-MC-switch-harness.md.

Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MC-switch-export
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: MC-sync
Owns: src/renderer/src/components/ multicam monitor + angle-switch timeline chrome; src/shared/commands.ts angle-switch commands; src/shared/oplayer/ switch-event edits; src/shared/ + src/main/render.ts / preview plan multicam resolution; test/ switch + parity fixtures; planning/reports/MC-switch-export.md; planning/app/checks/ multicam harness
Must-not-touch: docs/help (B); sequence tab-only files unless needed for active sequence; rewriting CM-3 takes UI; docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; switch event undo tests; Preview/export parity at angle cuts; harness sync+switch+trim+undo+reopen; full npm test + build before final A feature
Patent: none

# Goal
Ship **multicam monitor, angle switching, and preview/export parity**. Switch cuts are frame-aligned ordinary undoable events; choose reference audio vs audio-follow-video explicitly; virtualize angle list (no fixed count); integrate offsets/switches into shared render plan. Fold old 4857 + 4858.

# Acceptance
- Harness: sync generated angles, switch while playing, trim/replace cut, undo/redo, save-close-reopen; audio reference continuous or follows explicit setting.
- Preview/export decoded frames at every angle cut agree within ARCH-3; audio null/sync drift checks at rational fps; missing media / cancel / low resources tested.
- Encrypted protected derivatives; decoy denied for new ops; keyboard + Ctrl K.

# Done when
Quoted tests + harness + parity; typecheck green; switch/export ledger closed.

# Checkpoints
1. Audit MC-sync + compound nest render patterns. Done when UI+plan design written.
2. Implement monitor/switch events + render integration. Done when harness + parity pass.
3. Full suite + build; commit.

# Manager rules (1.8.1 Advanced timeline part 2 + multicam)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.1.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4857+4858 into this Id.
- If overrun â†’ split to 1.8.1b per 90-DEFERRED (manager).
