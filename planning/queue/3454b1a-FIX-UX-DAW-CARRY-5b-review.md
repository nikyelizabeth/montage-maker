# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-DAW-CARRY-5b-review
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: UIREVIEW-DAW-CARRY-5b
Owns: src/shared/{viewIntentPolicy,uiSync,workspace}.ts, src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/*, src/renderer/src/store/{viewUi,uiSync}.ts, src/main/{workspaceWindows,replicaRelay,windows}.ts, test/*.test.ts (related), docs/help/music/*, docs/help/workspace/*, planning/app/checks/carry5*.mjs, planning/app/shots/carry5b-fix-*, planning/reports/FIX-UX-DAW-CARRY-5b-review.md, planning/reports/fidelity (side-by-sides only), planning/queue (the review file below only)
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline in test/ui/baselines, stable 1.2.0 paths
Tests: npm run typecheck; related test/*.test.ts; harness via planning/hw.ps1 check planning/app/checks/carry5-arrangement-popout.mjs (after npm run build)

# Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-CARRY-5b.md (verdict FAIL, 3 medium). Board: planning/designs/concept/MainV3.png (lower editor panel / Inspector region, arrangement region). Do not touch anything already signed (pop-out header, Detached placeholder convention).

## Platform fit
- Reuses: shared Inspector/panel spacing tokens (docs/design-system/), existing harness helpers in planning/app/checks/carry5*.mjs.
- Registers: nothing new.
- Specialised: none. New shared pattern: no.

## Checkpoints
1. **M1 Inspector inset** (MusicInspector.tsx, Clip tab): the section title ("MIDI notes") and the property search field start at x=0 against the panel edge. Give the Inspector body the same left/right inset as the tab row above (design token, no raw px). Done when: re-shot carry5b-fix-inspector-1366.png shows title and search inset like the tabs; Read the board region and the shot and compare.
2. **M2 Selection visible at 1366x768**: with a note selected in the Piano roll pop-out, the editor Inspector must show the selection (count "1 note selected" and the note's pitch/velocity) without scrolling at 1366x768 — e.g. show the count in the section header and put the selected-note fields first / auto-scroll the section into view. Do not hide other properties. Done when: carry5-music-selection harness still passes and the 1366 shot shows the count + pitch above the fold; Read both images.
3. **M3 Missing evidence**: extend planning/app/checks/carry5-arrangement-popout.mjs (or a new carry5b-fix-shots.mjs) to shoot the arrangement pop-out and the Detached placeholder in Mirage, Light, HC, 125 %, 150 % and the pop-out at 1280x800 (planning/app/shots/carry5b-fix-*.png). Fix anything unreadable/clipped you find (same standard as review3 N3/N6). Done when: all shots exist, Read each, list results in the report.
4. Optional lows (cheap only): F6/X4 tooltips for the "1.1" corner label and the "↕" height button; F11 search placeholder wording ("Search MIDI note properties…"); X6 a "Show window" button next to Dock back in the placeholder only if it reuses an existing command.
5. Report planning/reports/FIX-UX-DAW-CARRY-5b-review.md with a difference table (element | board | app | fixed/MISSING-with-reason), side-by-side via `npm run fidelity:compose`, tests with real output. Commit each checkpoint (subject ends with `(<agent>)`, `git add -f` for planning files).
6. Queue the follow-up review `planning/queue/3454b1b-UIREVIEW-DAW-CARRY-5b-review2.md` (Model: opus, Agents: claude-opus, Depends: FIX-UX-DAW-CARRY-5b-review, template planning/templates/UIREVIEW-TEMPLATE.md). A new review MUST follow this fix.

## Manager decisions (already made, not findings)
- Record arm, inputs, metronome, tuner, file drop stay hidden in music pop-outs (editor-only IPC).
- Level meters stay flat in pop-outs for 1.6.9.
- Music Video combined lanes are not popped out; section ribbon appears only when the song has sections.
- Per-panel Dock back command (only window.dockAll) stays out of scope.
