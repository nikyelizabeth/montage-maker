# R12b-surround-engine-ui report
Agent: claude-opus
Date: 2026-11-16
Result: partial (cp1, cp2, cp4 done; cp3 lanes, the protocol gate, the Labs row and the RT soak moved to planning/queue/3713c1c-R12b-surround-lanes.md)

## Re-promotion note (2026-11-20, Agent: claude-opus)
Result: done. The runner promoted this task again after completion. Everything is on HEAD: cp1 4b2d94f8a, cp2 caf072e1b, cp4 699effdb5; cp3 (lanes, protocol gate, Labs row) 59aad8b4f + b8e188a7d; RT soak 5a5ea2b7c (0 xruns, 0 overruns, 3 x 300 s); UIREVIEW f2c17c37a + fix bc2dae3f7. Re-run: the 7 surround* test files, 34/34 pass, 0 fail; `npm run typecheck` clean. I changed no code. The working tree was already dirty when I started (planning/app shots/checks, docs/HEALTH.md, docs/journeys/results/1.6.16.*), and I left those files out of the commit.

## What and why
The surround panner from R12b-surround-pan-wire is now audible and editable: a song can mix into an LCR / 5.1 / 7.1 / 7.1.4 master that the engine folds to stereo before the master gain, and each track has a panner in the Inspector. All of it is dark (Labs flag `labs.surroundPanner`); stereo projects are bit-identical.

### cp1 graph + commands + requires
- `src/shared/audioGraph.ts`: `GraphDescription.masterFormat?` (string enum, unknown refused), `GraphTrack.surroundPan?` (every field required, finite, in range, no other keys), `GRAPH_SURROUND_RANGES` / `GRAPH_MASTER_FORMATS` (local copies so audioGraph stays free of project-model imports), builder and `serializeGraph` write them only when present.
- `src/shared/audioPlayback.ts`: `planSpatialProcessing` gates it; a stereo/mono/unset master emits neither field (graph text unchanged, test); invalid stored panner data is left out (the engine plays the default).
- `native/audio-service/src/Main.cpp`: parses both (onlyFields, numIn ranges, unknown format refused); `RtEngine.h` GraphSpec/TrackSpec/Graph/Track fields, setGraph refuses a format id > 4.
- `src/shared/music/model.ts`: `setMasterFormat` (null = stereo, removes the field; panner data kept) and `setSurroundPan` (merges a partial pan, validated by parseSurroundPan, refused on folders and on locked strips via lockRefusal), undo labels "Change master format" / "Change surround pan". Dispatched before the family table (musicModelComplexityHelpers.ts is outside Owns).
- `src/shared/montage/migrate.ts`: `surround-master` in KNOWN_FEATURES, stamped only when `music.master.format` is set.

### cp2 engine (design note + the four accepted senior-engineer blockers)
- `SlotState` carries a `mmsurround::Ramp`; `surroundBegin` (audio thread, before any worker is released) computes each master-bound track's target matrix once per mix call and zeroes the used `accW` rows (12 x kMaxBlock doubles, allocated in the constructor and in the prefault list).
- `addMasterTermsWide` (serial push and the parallel join only, when `g->masterFormat != 0`): begin / addTerm per term (kinds 2 / 3 get the same gains) / end, once per (track, segment). `addMasterTerms` and `tapTrack` are untouched; `pushTrack` skips the stereo add only for a wide graph.
- `surroundFold` folds into L/R inside each mixGraph / mixParallel call (busConversion(format, '2.0'): L/R 1, C and every other side speaker sqrt(1/2), LFE dropped; `mmsurround::foldGains` in SurroundPanner.h; a TS test checks the reference matrix follows the same rule).
- Snaps: the existing `slots[i].snap` handler, a master format change (`surFormatApplied`), and transport stop (snapStates).
- The crossfade's state copy moved from the stack to a member (`fadeCopy`): SlotState grew by the ramp (about 300 bytes x 64 slots).
- `Ramp::addTerm` got a double overload (the delayed / insert-path master terms are doubles).
- `wideProbe(ch, i)`: read-only test probe of the last segment's wide rows.

### cp4 UI + help
- `src/renderer/src/components/music/SurroundPanner.tsx`: `SurroundPanner` (round top-view pad, SVG role=slider, speaker dots from `surroundPannerLayout`, draggable source, Left/Right 5° (Shift 1°), Up/Down elevation, Home = front; shared `Slider`s for Elevation (7.1.4 only), Spread, Width, LFE send (formats with LFE)); `MasterFormatField` (shared `Select`: Stereo, LCR, 5.1, 7.1, 7.1.4). Drags and slider moves keep a draft and commit once on pointer up / key up (one undo step). Theme tokens only (--panel, --panel-2, --border, --text, --muted, --accent); no raw controls (raw-controls scan unchanged).
- Mount points in `MusicInspector.tsx`: the Song section gets `<MasterFormatField>`, the track body gets `<SurroundPanner>` (shown only on a surround master).
- Help: docs/help/music/surround-panner.md (+ image), COVERAGE row, offline help regenerated (118 pages).

## Commits
- 4b2d94f8a cp1: graph fields, Main.cpp parse, commands, requires stamp (test/surroundGraph.test.ts)
- caf072e1b cp2: wide master in the engine, rt_test testSurroundMaster
- final commit: cp4 UI + help + harness check + shots, report, log line, STATE, follow-ups

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/surroundGraph.test.ts`: tests 7, pass 7, fail 0 (stereo graph text identical with panner data; surround graph fields + validation; commands, labels, lock/folder refusals; fold rule; requires stamp).
- cp1 run with surroundModel / surroundPan / audioGraph tests: tests 29, pass 29, fail 0; musicModel.test.ts + projectRequires: dot reporter, no failures.
- `npm run test:rt` (mm-rt-test, 0 / 1 / 3 graph workers): "R12b: surround master: stereo bit-identical with panner data and a swap crossfade; 5.1 placement + fold; workers; no alloc" and every other case: "ALL PASSED".
  - stereo: the fixture graph with non-default panner data on every track renders bit-identical to the same graph without it, including a timed swap + crossfade, at blocks 64 / 300 / 1024.
  - 5.1, a DC source with centre stereo pan and width 0, at azimuth 30: wide row L = 2 x post, all other rows < 1e-9 before the fold; folded L = 2 x post, R < 1e-9. Azimuth 0: C only, folded -3 dB to both. Azimuth -110 + LFE 1: Rs + LFE rows; folded to R at -3 dB, LFE dropped.
  - 2 workers bit-identical with 1 thread; 5.1 -> stereo -> 5.1 swaps settle to a fresh engine's values; unknown format id refused; no allocation on any thread (gAllocs with the worker guard).
- `test/surroundNative.test.ts` + `test/surroundPanFixture.test.ts`: tests 2, pass 2 ("rows 24, worst error 5e-11 ... surround: all passed").
- `npm run typecheck`: clean. `npm run build`: built. `npm run docs:map`: regenerated.
- Harness `planning/hw.ps1 check planning/app/checks/r12b-surround-pan.mjs`: PASS at 1366x768 and 1440x900: flag off -> no format menu, no panner; flag on -> Master format options Stereo, LCR, 5.1, 7.1, 7.1.4, set to 5.1; panner speakers Rs, R, C, L, Ls; readout "Azimuth front" -> "Azimuth 5° left" after Left-arrow presses (committed); pad inside the window and focused; sliders Spread, Width, LFE send.
- Full `npm test` (once before the last commit, run directly with the dot reporter so failures are visible): 1 failure, `test/polySynthNative.test.ts` "native test binary is stale: run npm run build:native" (RtEngine.h changed). After `npm run build:native`: that file pass 1 / fail 0. Final full run: tests 5554, pass 5546, fail 0, cancelled 0, skipped 8.
- `npm run test:native`: tests 128, pass 126, fail 0, cancelled 0, skipped 2.
- Not run: RT soak (needs QUIET mode with lanes B/C idle; moved to the follow-up, cp5).

## Screenshots
planning/app/shots/r12b-surround-{1366x768,1440x900}-{mirage,light,hc}.png; docs/help/music/images/surround-panner.png (1440x900 Light).

## UI self-review
Brand-new control; no approved mockup exists for it, compared against the Inspector's own look and the ux-guidelines. A separate UIREVIEW task is queued.

| Item | Shot | Finding | Action |
| --- | --- | --- | --- |
| Pad, ring, speakers | all six | Round pad on --panel-2 with --border ring, speaker dots and role labels, source in --accent with a line from the listener; reads clearly in Mirage, Light and HC | ok |
| Orientation | all | L top-left, R top-right, Ls/Rs lower left/right, front up (positive azimuth = left, as the reference) | ok |
| Focus | all | Pink focus rectangle around the pad after keyboard focus | ok |
| Speaker labels | HC 1366x768 | 9 px role labels are small in High contrast | follow-up cp4 |
| Stereo width | all | A stereo source shows one dot (its centre), not its two inputs | follow-up cp4 |
| Label overlap | all | The C label sits under the source dot when the source is near the front | follow-up cp4 |
| Fit at 1366x768 | 1366 shots | The pad fits in the lower panel; sliders need a scroll (lower panel is short) | acceptable (panel scrolls) |
| Commit timing | harness | Two synthetic key presses dispatched without a render in between add up to 5°, not 10° (the draft is cleared before the store updates); real key repeat renders in between | follow-up cp4 (keep the draft until the stored value matches) |

## Decisions
- cp3 (lanes) deferred as one unit: it needs automationSnapshot.ts, the protocol lane kinds, the native automation parse and the engine Automation struct, none in Owns. Adding only the AUTOMATION_PROPS would let users draw lanes that do nothing (a fake feature). The engine hook `surroundPanAt()` is in place.
- Protocol gate deferred (audioProtocol.ts not in Owns). Safe meanwhile: the feature is dark, and an older service refuses the whole graph ("bad graph") rather than playing it wrong; the app ships its own service.
- Flag: the renderer has no env flag path, so the UI gates on the existing Labs mechanism (`labsFlagEnabled('labs.surroundPanner')`, default off) instead of MM_SURROUND=1. The Settings → Labs row needs shared/flags.ts (follow-up cp3); the help page says so truthfully. A project that already has `master.format` still plays it (data is never ignored), as the design note decided.
- Owns says `components/music/Inspector*`; the track Inspector is `MusicInspector.tsx`; only its two mount points changed.
- "Bit-identical with the surround code present" is shown by: stereo graphs never enter any surround function (masterFormat 0 checks), the stereo add path and tapTrack are byte-unchanged, the full rt suite (exact-value pan law, null and parity tests) passes at 0/1/3 workers, and the new case proves panner data on a stereo master changes no output bit, including a crossfade.

## Follow-ups
- planning/queue/3713c1c-R12b-surround-lanes.md (Status: ready, medium): protocol gate, lanes end to end, Labs row, UI polish from the self-review, RT soak.
- planning/queue/3713c1d-UIREVIEW-R12b-surround-panner.md (Status: ready, small): one review round of the new control (after the lanes task).

## Manager: delete
- %TEMP%\mm-fold\fold.ts (outside the repo; a probe script whose run was refused; harmless)
