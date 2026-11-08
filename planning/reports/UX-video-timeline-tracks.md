# UX-video-timeline-tracks
Agent: claude
Result: partial

## Done
- CP1 (commit b41bc27b): Advanced timeline label column default width 76 -> 150 px (src/shared/timelineView.ts). Panel rows now show name, a sub-label (Auto media / Assigned media / Mirror of panel N, when row height >= 28) and M/S toggles that call the existing editPanelSound (same state as the Mixer; undoable). Modules: TimelineView.tsx, shared/timelineView.ts.
- Lock and FX: MISSING, panels have no lock or FX state; not faked.

## Checks
- npm run typecheck: ok (no output errors).
- node --import ./test/ts-hooks.mjs --test test/timelineView.test.ts test/uiReachability.test.ts: tests 14, pass 14, fail 0.
- Not run: harness screenshot, full npm test, build.

## Not done
CP2-CP5, plus the CP1 harness screenshot. Moved to planning/queue/3444f9c-UX-video-timeline-tracks-b.md.

Codex decision: stopped after CP1 in this session; the remaining work (canvas row heights, section ruler, playhead flag, harness fidelity run) needs a fresh session.
