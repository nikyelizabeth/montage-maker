# R12b-surround-lanes report
Agent: claude-opus
Date: 2026-11-16
Result: partial (cp1-cp4 done; cp5 RT soak not run: no QUIET mode, lanes B and C held their locks; moved to planning/queue/3713c1cb-R12b-surround-soak.md)

Re-promoted 2026-11-20 (claude-opus): all work is on HEAD. cp1+cp2 59aad8b4f, cp3+cp4 b8e188a7d, cp5 RT soak done by the follow-up in 5a5ea2b7c (QUIET, 5.1 + 6 moving surround lanes, 0 xruns). Re-run on HEAD: `npm run typecheck` clean; surround* tests 34/34 pass, 0 fail. No code change. Task Result now: done.

## What and why
Finishes what R12b-surround-engine-ui left: the protocol gate for the surround graph fields, surround automation lanes end to end (project -> snapshot -> wire -> engine), the Labs switch in Settings, and the panner polish from that task's self-review. Everything stays dark behind `labs.surroundPanner`; stereo projects are unchanged (graph text, protocol needs, output).

### cp1 protocol gate
- `src/shared/audioProtocol.ts`: `PROTOCOL_VERSION` 36, `SURROUND_PROTOCOL = 36`, field-level `usesSurround`: a `setGraph` with `masterFormat` or any track `surroundPan`, or a `setAutomation` part with a `surround*` lane, needs 36. Stereo graphs (even with stored panner data, which the graph builder leaves out on a stereo master) need nothing new.
- `native/audio-service/src/Main.cpp`: `kProtocolVersion` 36 (comment lists it). The shared/native agreement test (audioInserts.test.ts) passes.

### cp2 lanes end to end
- `src/shared/music/automation.ts`: `SURROUND_AUTOMATION_PROPS` (surroundAzimuth, surroundElevation, surroundSpread, surroundWidth, surroundLfe) appended to `AUTOMATION_PROPS`, range 0..1 (`isSurroundAutomationProp`). Track lanes; mapped by `surroundPanFromNorm` (linear, so azimuth moves linearly in degrees, as the manager decided).
- `src/shared/music/automationSnapshot.ts`: the five kinds in `SNAPSHOT_KINDS` (wire value = the lane's 0..1; ranges 0..1); master-targeted surround lanes are never built. automationWire.ts needed no change (kind-generic).
- `src/shared/music/automationLane.ts`: labels "Surround angle / elevation / spread / width / LFE send"; values shown in degrees or percent.
- Native: `AutoKind::Surround*` (+ `surroundParamOf`), Main.cpp parses the five kind strings, `Automation::sur` (lane per track and parameter, master lanes counted as ignored), `surroundPanAt(g, tr, at)` replaces the base fields with the lane values (mmsurround::fromNorm) at `at - autoPost` (post-fader content position, like the volume lane).

#### Decision: fixed 64-frame gain grid for laned tracks (touches surroundBegin / addMasterTermsWide, outside the strict Owns)
The first version read the lanes once per segment (as the task suggested) and let the slot ramp run across the segment. The live-vs-export test showed the result depends on segment length: live at 256-frame blocks vs the export's 4096-frame chunks differed by 0.068 (-20 dB) during a 60° sweep, a preview/export disagreement. Fix, kept inside the surround-only path: a track WITH surround lanes gets its gains as straight lines between knots every 64 timeline frames (knot = the panner matrix at the lane values on the last frame of each cell), applied piece by piece inside each segment through the same `Ramp`. The result no longer depends on the device block size, the export chunking or command splits beyond float rounding. Tracks without surround lanes and stereo masters keep the exact previous code path (testSurroundMaster unchanged and passing). Cost: two matrix computations per laned track per 64 frames on the audio thread, no allocation, no locks. `SurroundPanner.h` (outside Owns) is unchanged.

Measured (mm-rt-test, testSurroundLanes, 5.1 master, azimuth lane +30 -> -30 between 4000 and 20000 frames):
- before the move folded to L only, after it to R only, both sides mid-move; no sample step above 1e-3
- live block 64 vs 4096: max |diff| 0; block 333 vs 4096: 5.96e-08; block 256 vs 4096: 0
- offline render == live at the same segmenting, sample for sample; parallel join (2 workers) bit-identical with one thread
- no allocation while rendering; value 1.5 refused ("point value is out of range"); a master surround lane is ignored (applied 0, ignored 1); a stereo master with the same lane is bit-identical to no lane

### cp3 Labs row
- `src/shared/flags.ts`: `labs.surroundPanner`, "Surround panner", risk medium, default off.
- Help page names **Settings → Labs → Surround panner**. The harness check now turns the flag on through Edit → Preferences → Advanced → Labs (clicks the row's switch, reads back `montage.labs.flags`, closes the dialog).

### cp4 UI polish (SurroundPanner.tsx)
- Speaker labels 11 px in `--text` (were 9 px `--muted`); the speaker ring moved 6 px inward so the front label is not clipped.
- The track's two inputs are drawn as small rings at azimuth ± width/2 (left input on the left).
- The draft is kept (in state and a ref) until the stored settings match it: no flash back after a commit, and fast repeated keys add up (harness: two nudges read "5° left" then "10° left", never "front" in between).
- Double-click reset on a slider commits (wrapper `onDoubleClick` reads the draft ref).
- Automation recording: while the strip is in Write / Touch / Latch and the transport runs, a panner move goes through `laneValue` / `laneRelease` (like the mixer's pan) and records the surround lane of that parameter instead of the static value. Without this there was no way to create a surround lane in the app. A lane cannot be added from a menu yet (`staticValue` in shared/music/automationControl.ts, outside Owns, would start it at 0.5); the help page says so.
- Help page: Settings switch, input rings, double-click reset, a new "Automate the position" section (lanes, the linear-in-degrees path, block-size independence), limits updated. Help image refreshed from the new Light 1440x900 shot; offline help regenerated (118 pages).

## UI self-review (shots read: Mirage, Light, HC at 1366x768 and 1440x900)
| Item | Before (engine-ui shots) | Now | Verdict |
|---|---|---|---|
| Speaker labels in HC | 9 px muted grey, hard to read | 11 px white, readable | fixed |
| Speaker labels in Light | 9 px light grey | 11 px dark text | fixed |
| Front "C" label | fine at 9 px | first build at 11 px clipped at the top; ring moved 6 px in, now whole | fixed |
| Stereo inputs | not shown | two small accent rings either side of the source | done |
| Flash back after commit | readout returned to "front" briefly | harness sees 5° then 10°, never front | fixed |
| Double-click reset | did not commit | commits, read back after re-mount ("0 %") | fixed |
| Layout at 1366x768 | panner + readout fit, sliders below the fold | unchanged (Inspector scrolls) | ok |
No mockup exists for this control (it is an R12b work-ahead); compared against the previous task's shots and the UX guidelines (tokens only, shared Slider/Select, no new raw controls).

## Commits
- cp1+cp2: see git log "R12b-surround-lanes cp1+cp2"
- cp3+cp4 + report: the final commit of this task

## Tests
- `npm run typecheck`: clean
- `node --import ./test/ts-hooks.mjs --test test/surroundLanes.test.ts test/surroundGraph.test.ts test/surroundPan.test.ts test/surroundModel.test.ts test/surroundNative.test.ts test/audioInserts.test.ts test/multibandEditor.test.tsx`: 53 pass / 0 fail
- automation tests (10 files): 70 pass / 0 fail
- `npm run test:rt` (after `npm run build:native`): ALL PASSED at 0, 1 and 3 engine workers
- harness `planning/app/checks/r12b-surround-pan.mjs`: PASS at 1366x768 and 1440x900 (fails: [])
- full `npm test` (first run): 5558 tests, 5546 pass, 4 fail, 8 skip. All four failures were `36 !== 35`: asioDevices.test.ts:100, pluginSlotProtocol.test.ts:13, pluginStateProtocol.test.ts:10 and spaceMeasure.test.ts:148 pinned the NEWEST protocol number, which the rules forbid ("assert needs at least X"). Changed to `PROTOCOL_VERSION >= 35` (>= 29 for measureSweep); those 4 files re-run: 39/39 pass. The test files are outside Owns; this was the smallest fix the bump required.
- full `npm test` (final): 5558 tests, 5550 pass, 0 fail, 8 skip
- `npm run test:native`: 128 tests, 126 pass, 0 fail, 2 skip
- `npm run build`: built (renderer, main, preload)
- RT soak: NOT run (no QUIET mode; planning/AGENT-LOCK-B and AGENT-LOCK-C present)

## Incidents
- While working, planning/CODEX-TASK.md was found replaced by an older snapshot of R12b-surround-engine-ui (STATE 19:10, Status: ready). Nothing in this session wrote it; no other commits appeared. Restored to this task's text (verbatim from the session start) with a current STATE.

## Follow-ups
- planning/queue/3713c1cb-R12b-surround-soak.md (Status: ready, small): the RT soak in QUIET mode (owed since R12b-surround-engine-ui), 5.1 project with azimuth lanes vs a stereo run.
- Not queued (minor, for a later surround task): a menu entry to add a surround lane with the current value (needs `staticValue` support in shared/music/automationControl.ts); the panner could show the lane value while a lane plays in Read.

## Manager: delete
None.
