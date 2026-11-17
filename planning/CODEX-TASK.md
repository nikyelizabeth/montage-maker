## STATE (updated 2026-11-16T19:10 by claude-opus)
Last commit: (this commit) cp2 engine wide master
Done: cp1 (graph fields, Main.cpp parse, commands, requires; test/surroundGraph.test.ts). cp2 (SlotState Ramp, surroundBegin targets per mix call, addMasterTermsWide serial + parallel join, accW zero/fold inside each mix call, snaps on slot snap / format change / stop, fadeCopy member, foldGains in SurroundPanner.h; rt_test testSurroundMaster passes at 0/1/3 workers; RT soak NOT run: needs QUIET)
Next action: cp3 automation lanes surroundAzimuth..surroundLfe (automation.ts AUTOMATION_PROPS) -> engine snapshot -> surroundPanAt() in RtEngine.h reads them once per segment; offline render test
Failing: none
Files in progress (uncommitted): none

Status: ready
# Task
Overlap-ok: yes (inherits R12b-surround-pan-wire: 1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-surround-engine-ui
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-surround-pan-wire
Owns: src/shared/audioGraph.ts (masterFormat + GraphTrack.surroundPan + validation only), src/shared/audioPlayback.ts (pass master.format / track surroundPan only), native/audio-service/src/Main.cpp (graph parse of the two fields only), native/audio-service/src/RtEngine.h (wide master accumulator, addMasterTermsWide, SlotState ramp only), native/audio-service/src/SurroundPanner.h, native/audio-service/test/rt_test.cpp (surround cases only), src/shared/music/automation.ts (surround lane props only), src/shared/music/model.ts (setMasterFormat / setSurroundPan commands + labels only), src/shared/montage/migrate.ts (one KNOWN_FEATURES entry + deriveRequires line only), package.json (add test/surroundNative.test.ts to test:native only if wanted), src/renderer/src/components/music/SurroundPanner.tsx, src/renderer/src/components/music/Inspector* (mount point only), docs/help/music/surround-panner.md, docs/help COVERAGE row, test/**/surround*, planning/app/checks/r12b-surround-pan.mjs, planning/app/shots/r12b-surround-*, planning/reports/R12b-surround-engine-ui.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; the stereo pan law and stereo master path (byte-identical output for stereo projects); tapTrack / solo bus; master chain, masterTap, device output and export (stay stereo; wide output is R12b-multichannel-export); Atmos/Dolby or other brand layout names in UI/help
Patent: none known (pairwise amplitude panning; HOA/Ambisonics clear per checklist; no brand layouts)
Tests: npm run typecheck; test/surroundPan.test.ts, test/surroundModel.test.ts, test/surroundPanFixture.test.ts, test/surroundNative.test.ts + new targeted tests; mm-rt-test surround cases; full npm test + npm run build + npm run test:native before the last commit; RT soak when the RT path changes (QUIET mode)
Feature flag: the master format menu and the Inspector panner stay DARK behind MM_SURROUND=1 until cp4 passes.

# Goal
Finish the surround panner from R12b-surround-pan-wire: make it audible (engine wide master folded to the stereo device) and editable (commands, automation lanes, Inspector panner, help). Already done and committed: the design note + senior-engineer findings (planning/reports/R12b-surround-pan-wire.md, "cp0 design note" â€” READ IT, the four accepted blockers are binding), the model fields `master.format` / `MusicTrack.surroundPan` with validation, and the native kernel `SurroundPanner.h` (computeMatrix with 1e-6 parity to the TS reference, `Ramp` begin/addTerm/end/snap, sanitize, fromNorm).

## Checkpoints
1. Graph + commands: `GraphDescription.masterFormat?` (string enum lcr|5.1|7.1|7.1.4, unknown refused) and `GraphTrack.surroundPan?` (onlyFields, finite, in range) in audioGraph.ts; audioPlayback.ts emits them only when `planSpatialProcessing` says spatial (stereo graph text unchanged: test). Main.cpp parses them, rejecting non-finite/out-of-range. model.ts commands `setMasterFormat` (format or null = stereo; removes the field for stereo) and `setSurroundPan` (track id + partial SurroundPan; refused on locked strips) with undo labels. migrate.ts: `surround-master` in KNOWN_FEATURES, stamped by deriveRequires only when `music.master.format` is set. Done when targeted tests pass and a stereo project's graph JSON and requires are unchanged.
2. Engine (per the design note and the accepted blockers): `SlotState` gains a `mmsurround::Ramp`; targets computed once per segment next to computeTargets (lanes read once per segment via fromNorm); `addMasterTermsWide` (pushTrack + parallel join only, when `g->masterFormat != 0`) adds every master-bound track's post terms through the ramp into a preallocated 12 x kMaxBlock double `accW`; zero/accumulate/fold (busConversion(format, 2.0) coefficients, LFE dropped) INSIDE each mixGraph/mixParallel call; ramp snapped in the slots[i].snap handler and on masterFormat change; tapTrack untouched. Done when: rt_test proves a stereo project renders bit-identical (incl. a crossfade block) with the surround code present; a 5.1 render of a mono click at azimuth 30 has energy on L only before the fold (wide accumulator probe) and the expected folded L/R after; no allocation in the audio thread; RT soak no new xruns.
3. Automation lanes `surroundAzimuth|surroundElevation|surroundSpread|surroundWidth|surroundLfe` (0..1, automation.ts AUTOMATION_PROPS) reach the engine snapshot. Done when a lane moves the panner in an offline render test.
4. UI + help: `SurroundPanner.tsx` (circular pad with speaker dots from `surroundPannerLayout`, draggable source, Elevation/Spread/Width/LFE from the shared ui library, keyboard nudges, every theme, 100-200 % scale) mounted in the track Inspector only when the master is surround and MM_SURROUND=1; master format menu behind the same flag; help page docs/help/music/surround-panner.md + COVERAGE; harness check + shots (Mirage, Light, High contrast at 1366x768 and 1440x900); UI self-review table; queue ONE UIREVIEW task (brand-new control). Done when shots are read and offline help is regenerated.

## Manager decisions
- Generic layout names only (LCR, 5.1, 7.1, 7.1.4). No object-audio authoring; no binaural renderer.
- Master gain, master inserts, meters, masterTap, device output and export stay stereo here (the wide master is folded before the master gain stage); a real multichannel output/export is R12b-multichannel-export.
- v1 limits (documented in help): every track output enters the panner as its post-fader stereo pair (the stereo pan runs before the inserts, so it also places the signal); the stereo fold is the ME-4 -3 dB fold, not the stereo pan law.
- If the engine change cannot keep stereo output bit-identical, stop after cp1 and report partial (never change the stereo path to make surround fit).
