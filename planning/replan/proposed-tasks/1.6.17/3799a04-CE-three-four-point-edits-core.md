# Task

Status: proposed
Model: sonnet
Id: CE-3pt-core
Release: 1.6.17
Lane: A
Size: large
Depends: CE-monitors
Owns: src/shared/montage (edit.ts, ripple.ts, pointEdit.ts new), src/shared/oplayer, test/
Must-not-touch: src/renderer components, native/
Tests: npm run typecheck; test/pointEdit.test.ts (new); test/edit.test.ts; test/ripple.test.ts; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Pure-logic three-point and four-point edits from source marks to the program timeline: insert (ripple later clips), overwrite, replace (match the marked source region to the clip under the playhead), fit-to-fill (retime the source mark range to fill an existing timeline gap/range, using speed.ts, refused outside 0.25..4 with a clear message).

## Checkpoints
1. Audit insertClips/moveClips/rippleRemove/fillPanel/setClipSpeed/laneWindow: record what is reusable. Done when edge-case table (gap, scene end, panel offset, locked lane, linked panels) is written.
2. Ops `edit.insert`, `edit.overwrite`, `edit.replace`, `edit.fitToFill` with 3-point inference (any 3 of src in/out, timeline in/out) and 4-point behaviour; one undo step each; frame-exact at rational fps. Done when tests cover each + undo + linked panels + sync lock.
3. Verify and document; no UI yet (UI is CE-3pt-ui). Done when tests quoted, MAP regenerated.
