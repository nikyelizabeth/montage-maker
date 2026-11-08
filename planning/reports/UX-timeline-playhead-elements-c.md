# UX-timeline-playhead-elements-c
Agent: claude
Result: partial

## Done
- CP2 (commit 83897deb): TimelineView's canvas playhead (line + triangle) removed; a DOM `<Playhead>` in `.tl-ph-host` is moved by `placePlayhead()` from the existing draw loop/rAF (no per-frame React state). Combined uses the same component. No per-view playhead CSS remains (grep of *.css for "playhead": only the shared comment in ui.css).
- Tests: `npm run typecheck` ok; `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/uiLibrary.test.ts` 22 pass, 0 fail.

- CP3 (commit 148f4e81): `ui/usePlayheadScrub.ts` hook (head drag with pointer capture, rulerSeek, snapTime/Alt, bubble, snap tag, dblclick loopAround, nudge keys) + `test/playheadScrub.test.tsx`. Typecheck ok, playheadScrub 4/4 (as recorded in the commit message). The hook is exported from ui/index but not yet wired into TransportBar/TimelineView/Arrangement.

## Not done
Wiring of the hook, then CP4-6, moved to planning/queue/3444f9a-UX-timeline-playhead-elements-d.md (now starts at wiring + CP4). No in-app screenshot taken for CP2/CP3 (CP5 covers it).

## Note
Bash `rm` refused: untracked planning/tmp-edit.cjs and planning/tmp-edits.json remain (not committed); delete them.
