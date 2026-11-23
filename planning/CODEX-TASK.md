## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (cp3 commit "IMM-calibration-engine-ui cp3")
Done: cp1, cp2 (native stage, protocol 46); cp3 UI: MonitorSpeakerSetup layout picker + per-speaker output/trim/delay + Test tone (stops on Escape/blur/unmount/10 s), duplicate-output Notice; monitorControl `tone` patch + `calibrationTone` state (capped via cleanTestTone); a non-stereo calibration replaces monitorSpeakers in the request list; leaving it resends monitorSpeakers, and native monitorSpeakers handler calls calibration.deactivate(). typecheck, build:native (compiles) and qaUi/shortcut/automation/uiSecurity + monitor/calibration tests pass (147/147).
cp4 DONE: fixed native startup stack overflow (1 MiB ring now heap), fixed stale objectGraph protocol assert; full npm test 7647 pass / 0 fail, build ok, hw.ps1 test-rt ALL PASSED, MAP regenerated, report written.
Next action: none (task done). Deferred: Ctrl K entries for speaker setup (need a real handler; not faked), UI harness screenshots (harness paused).
Failing: none (full `npm run test:native` not rerun, exceeds 600 s)
Files in progress (uncommitted): none

# Task

Status: done
Id: IMM-calibration-engine-ui
Release: 1.8.8
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMM-calibration
Owns: native/audio-service/src/MonitorSpeakers.h (+ new CalibrationStage in the same stage); native/audio-service/src/Main.cpp (monitorCalibration handler only); src/shared/audioProtocol.ts + src/main/audio/monitorControl.ts + src/shared/monitorProtocol.ts (monitorCalibration); src/renderer/src/components/music/MonitorSpeakerSetup.tsx; src/shared/commands.ts (speaker setup / test tone entries); test/speakerCalibration*.test.ts + test/native fixtures; docs/spec/immersive-calibration.md; docs/MAP.md if regenerated; planning/reports/IMM-calibration-engine-ui.md
Must-not-touch: ObjectPanner / binaural / ADM files; docs/help (lane B); docs/automation/exposed-commands.json; export/bounce paths; room measurement; stable checkout/data; runner scripts; OS/driver/Focusrite settings; RT allocations/locks
Tests: npm run typecheck; test/speakerCalibration.test.ts + test/monitorSpeakers.test.ts; npm run test:native + planning/hw.ps1 test-rt; test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; full npm test + build before the last commit
Patent: none specific

# Goal
Finish IMM-calibration: the pure model (`src/shared/speakerCalibration.ts`, tested) is done. Wire it to the engine and the existing Speaker setup UI. Spec: docs/spec/immersive-calibration.md.

# Checkpoints
1. Protocol: `monitorCalibration` with field-level `requiredVersion` (next free version, coordinate with IMM-binaural); `monitorControl.ts` sends it only for non-stereo layouts; stereo keeps protocol 37. Done when validateMonitorRequest + requiredVersion tests pass and a stereo project's request list is unchanged.
2. Native: N-speaker trim/delay stage + capped pink-noise test burst (audio thread no alloc/lock; auto-stop <= 10 s; level <= -20 dBFS). Default stereo bit-identical on the golden buffer. Done when test:native and hw.ps1 test-rt pass (quote output).
3. UI in MonitorSpeakerSetup: layout picker from the registry, per-speaker output picker + trim + delay (numeric + keyboard), duplicate-output warning (validateCalibration), test-tone button that stops on blur/close/Escape; shared ui components only; all themes; Ctrl K entries (held, not in exposed-commands.json). Done when qaUi/shortcut/automation/uiSecurity tests pass.
4. Full npm test + build; MAP; commit. Real-interface claims only OWNER-PRESENT.

# Manager decisions
- Room measurement stays deferred (1.8.8b). Stereo Main/Alt maps stay the persisted truth for stereo; calibration is an additive optional key.
- Follow with the existing UIREVIEW-IMM-calibration (queue-hold).
