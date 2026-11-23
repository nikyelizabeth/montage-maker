## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (IMM-calibration model + spec)
Done: cp1 audit/plan, cp2 model (speakerCalibration.ts + tests)
Next action: engine + UI continue in planning/queue/2350a13b-IMM-calibration-engine-ui.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMM-calibration
Release: 1.8.8
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMM-contract
Owns: src/shared/monitorSpeakers.ts (extend beyond L/R/Sub); native/audio-service/src/MonitorSpeakers.h; src/shared/audioProtocol.ts + src/main/audioService* for speaker-map protocol; src/renderer Monitoring / Speaker setup files only; src/shared/commands.ts registry for speaker setup / test tone; test/monitorSpeakers*.test.ts + native monitor fixtures; docs/MAP.md if regenerated; planning/reports/IMM-calibration.md
Must-not-touch: ObjectPanner / binaural / ADM files (other IMM-*); docs/help (lane B); docs/automation/exposed-commands.json; export/bounce paths; room-measurement greenfield (deferred); stable checkout/data; runner scripts; changing OS/driver/Focusrite Control settings; RT allocations/locks
Tests: npm run typecheck; monitor speaker tests; npm run test:native / planning/hw.ps1 test-rt when native touched; full npm test + build before final DSP stage commit
Patent: none specific

# Goal
Ship **speaker calibration** for N-channel layouts: extend the existing monitor speaker map (today Left/Right/Sub trim âˆ’24..12 dB, delay, bass management) to any layout from the registry â€” per-speaker output, trim, distance delay, safe capped test tone â€” in the existing Speaker setup UI. Fold 512013â€“512014 + 5135/5136. **Room measurement deferred.**

# Acceptance
- Old stereo Main/Alt maps load unchanged; default stereo map bit-identical on golden buffer.
- Validation: finite ranges; no duplicate outputs unless explicitly allowed; additive persistence/versioning.
- UI: per-speaker pickers, trim/delay, pink-noise burst at safe low level with clear stop on blur/close; keyboard + numeric; all themes; Ctrl K.
- Real interface claims only with OWNER-PRESENT dated today; never change hardware settings/drivers/gain.
- Nothing in exposed-commands.json; stereo projects keep prior behaviour.

# Done when
Targeted + native tests quote real output; typecheck green; ledger calibration gaps closed; UIREVIEW may follow.

# Checkpoints
1. Audit MonitorSpeakers TS+H + protocol 37; name schema/version extension. Done when plan written.
2. Implement model + UI. Done when acceptance fixtures pass.
3. Typecheck + native/RT + targeted tests; MAP; commit.

# Manager rules (1.8.8 Immersive audio)
- Extend existing monitor stage â€” never a second one; OWNER-PRESENT for real hardware; never change drivers/gain.
- PREP version = next after 1.8.7 (ask manager if unclear); R Depends PREP + R-release-1.8.7.

# Manager decisions
- Merge calibration-model + calibration-ui into one Id; defer room-measurement to 1.8.8b.

## Manager notes
- Apply must-fix items for this feature from planning/reports/IMM-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
