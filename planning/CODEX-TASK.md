## STATE (updated 2026-11-16T21:30 by claude-opus)
Last commit: (this commit) cp3 Labs row + cp4 panner polish + report; task closed as partial (cp5 soak -> queue/3713c1cb-R12b-surround-soak.md)
Done: cp3 labs.surroundPanner row, help page, harness turns it on via Settings -> Labs (PASS both sizes). cp4 11 px labels, input rings, draft kept until stored matches, dbl-click reset commits, gesture recording into surround lanes; shots read, self-review in planning/reports/R12b-surround-lanes.md. Full npm test 5558/5550/0 fail/8 skip; test:native 128/126/0 fail/2 skip. Earlier: cp1 SURROUND_PROTOCOL 36 (audioProtocol.ts field-level gate: setGraph masterFormat / track surroundPan, setAutomation surround lanes; native kProtocolVersion 36). cp2 lanes surroundAzimuth..surroundLfe (automation.ts props 0..1, snapshot kinds, lane labels, Main.cpp parse, RtEngine AutoKind + Automation::sur + surroundPanAt; laned tracks use 64-frame timeline gain knots in addMasterTermsWide so live == export independent of block size). test/surroundLanes.test.ts 4/4; mm-rt-test ALL PASSED (testSurroundLanes).
Next action: none here. cp5 RT soak (QUIET only) -> planning/queue/3713c1cb-R12b-surround-soak.md
Failing: none
Files in progress (uncommitted): none
Note: at ~21:20 this file was found replaced by an older snapshot of R12b-surround-engine-ui (not by this session); restored to this task.

Status: done
# Task
Overlap-ok: yes (inherits R12b-surround-engine-ui: 1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-surround-lanes
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-surround-engine-ui
Owns: src/shared/music/automation.ts (surround lane props + ranges only), src/shared/music/automationSnapshot.ts (surround kinds only), src/shared/music/automationLane.ts (surround lane labels only), src/shared/audioProtocol.ts (one SURROUND_PROTOCOL version + field-level gate only), native/audio-service/src/Main.cpp (surround lane kinds in the automation parse + protocol number only), native/audio-service/src/RtEngine.h (Automation struct surround lanes + surroundPanAt only), native/audio-service/test/rt_test.cpp (surround lane cases only), src/shared/flags.ts (one Labs row), src/renderer/src/components/music/SurroundPanner.tsx, test/**/surround*, docs/help/music/surround-panner.md, planning/app/checks/r12b-surround-pan.mjs, planning/app/shots/r12b-surround-*, planning/reports/R12b-surround-lanes.md
Must-not-touch: stable checkout/data; runner/release scripts; existing planning/queue* files; the stereo pan law and stereo master path (byte-identical output for stereo projects); tapTrack / solo bus; master chain, masterTap, device output and export; brand layout names in UI/help
Patent: none known (pairwise amplitude panning; no brand layouts)
Tests: npm run typecheck; test/surroundGraph.test.ts, test/surroundPan.test.ts, test/surroundModel.test.ts, test/surroundNative.test.ts + new targeted tests; npm run test:rt; full npm test + npm run test:native + npm run build before the last commit; RT soak in QUIET mode (owed by R12b-surround-engine-ui too)

# Goal
Finish what R12b-surround-engine-ui left (planning/reports/R12b-surround-engine-ui.md, "Not done"): surround automation lanes end to end, the protocol gate for the new graph fields, the Labs switch, the RT soak, and the small panner UI polish found in its self-review. The engine hook `surroundPanAt(g, tr, pos0)` in RtEngine.h is where lanes plug in (read once per segment; the slot ramp hides the step).

## Checkpoints
1. Protocol: `SURROUND_PROTOCOL` (next number) in audioProtocol.ts + the native protocol number; field-level gate: a setGraph with `masterFormat` or any track `surroundPan` needs it (an older service would refuse "bad graph"). Done when the gate test passes and stereo graphs need no new protocol.
2. Lanes: `surroundAzimuth|surroundElevation|surroundSpread|surroundWidth|surroundLfe` in AUTOMATION_PROPS (range 0..1, mapped by surroundPanFromNorm), snapshot kinds, Main.cpp automation parse, RtEngine Automation per-track lanes, `surroundPanAt` overrides the base fields with the lane value at pos0 (mmsurround::fromNorm). Done when an offline render test shows an azimuth lane moving a 5.1 source from L to R (fold: left then right channel), live == offline, no allocation.
3. Labs row `labs.surroundPanner` ("Surround panner", risk medium) in shared/flags.ts; help page line updated to name the Settings switch. Done when the harness check turns the flag on through Settings → Labs.
4. UI polish (from the self-review): speaker labels readable in High contrast (9 px now); a stereo source shows its two inputs (azimuth ± width/2) as small dots; the draft is kept until the stored value matches (no flash back to the old position after a commit, so fast repeated keys add up); double-click reset on a slider commits. Done with shots (Mirage, Light, HC at 1366x768 and 1440x900) read and a self-review table.
5. RT soak in QUIET mode with a 5.1 project (owed): no new xruns vs a stereo run.

## Manager decisions
- Lanes are track lanes, 0..1 like effect lanes; azimuth interpolates linearly in degrees (documented in surroundPan.ts).
- If the soak cannot run (QUIET not available), report partial for cp5 only.
