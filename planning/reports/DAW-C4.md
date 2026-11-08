Task: DAW-C4 · Result: done

Changes:
- `src/shared/music/comping.ts` (new, pure): types `MusicTake` (sourceId by id, sourceStart, start, length), `TakeLane`, `CompRegion`, `Comp`, `AutoCrossfade`; `compRegions` (picks painted in order, newest wins, clipped to the take range, adjacent same-take regions merged); `autoCrossfades` (window of `fadeLength` centred on each edge where the take changes or regions do not touch; `floor(len/2)` before the edge); `takesFromPasses` (one take per loop pass from `expectedTakes`, passes before sample 0 counted as skipped); `validateComping` (take -> source, lane/comp -> track, lane -> take, region inside its take, no overlap, curve `linear`/`equalPower`, caps).
- `src/shared/music/model.ts`: optional section keys `takes`, `takeLanes`, `comps`; commands `addTakes` (creates the lane if new; refuses a lane that belongs to another track) and `setComp` (replaces the comp with this id, keeps its unknown keys); undo labels "Add takes" / "Set comp"; comping validation added to `validateSection`. No version bump (optional keys; old sections unchanged).
- `test/musicComping.test.ts` (new, 6 tests): three-take region list, exact crossfade positions (even/odd length, gap, zero length), comp edit undo (previous snapshot), unknown fields on takes/lanes/comps kept through edits and a save, stored-data checks (outside take, overlap, unknown source/take, bad curve), loop-pass automatic lane.

Commits: 05df1f4 1.6.6 DAW recording: DAW-C4 takes, take lanes, comps and auto-crossfades as project data and pure logic ...

Checks:
- `npm run typecheck`: clean (after fixing two narrowing errors and a test helper type error, all in the files above).
- `node --import ./test/ts-hooks.mjs --test test/musicComping.test.ts test/musicModel.test.ts test/musicSources.test.ts`: 27/27 pass (6 new, 21 existing).
- Full `npm test` and `npm run build` not run (task says typecheck and touched tests only).

Agent findings: none consulted.

Deviations / open questions:
- The undo test checks that the previous stored value still holds (commands are pure, the store keeps snapshots). It does not drive the app's undo stack; that plumbing is unchanged and not exercised here.
- Automatic lane takes assume each loop pass is stored as its own source starting at sample 0 (`sourceStart: 0`, take start = pass start on the timeline). DAW-C5 capture must write each take that way; this is not verified here.
- Takes with a negative start (count-in with negative origin) are skipped, not stored. Decide later whether DAW-C3 passes that start before 0 should be shifted.
- Crossfades are data only (window positions); no rendering (DAW-C8/B8).
- No take lanes UI: "not yet exposed" in the app, as the task allowed.
- HANDOFF/CHECKLIST not updated (the task does not say this step completes the stage). `src/renderer/src/styles.css` (modified before this run) and `.vscode/` were left out of the commit.

In-app checks: none (model only, per TASK.md).

Manual checks needed: none.
