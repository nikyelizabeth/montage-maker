## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this task's commit) DAW-ASIO2-device-buffer-latency partial
Done: backends §2, negotiation/revert §3, listing never loads a driver §8, reset re-open §6, driver settings §7 (protocol 9), WASAPI fallback §9, dropouts per minute, fake-device native test, driver matrix §11, help + spec §12
Next action: none in this task; remainder is planning/queue/3513b-DAW-ASIO2b-real-driver-roundtrip-channels-shots.md, then 3513b1 UI review
Failing: none (npm test 3717/3714/0 fail/3 skip; test:native 80/80)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-ASIO2-device-buffer-latency
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: 3512
Owns: native/audio-service (device manager, ASIO backend paths), device setup UI (Settings â€º Audio), tests, planning/app/checks, planning/reports
Must-not-touch: WASAPI behaviour (parity), release/publish scripts, saved project format (G4)

# Goal
Implement per docs/spec/2026-11-09-asio-integration.md, in the opt-in ASIO build only (JUCE_ASIO=1 via MM_ENABLE_ASIO); the default build behaves exactly as today.
- Backend choice: ASIO | WASAPI (shared/exclusive); remembered per profile; automatic fallback to WASAPI with a clear message if the ASIO driver fails to open or disappears.
- Device + channel selection for ASIO drivers; open the driver's control panel.
- Buffer size / sample rate: offer only what the driver reports; handle driver-initiated resets (buffer/rate change, clock change) without crashing or losing the project; re-open cleanly.
- Latency: show driver-reported input/output latency and a measured round-trip (loopback test) in Settings; feed recording latency compensation.
- Diagnostics: xruns/deadline misses per minute visible in the performance view.
- Tests: native unit tests with a fake ASIO-like device; soak:rt with the ASIO backend when a driver exists on the PC; WASAPI regression (soak + journeys unchanged). Driver compatibility matrix filled for whatever drivers are installed (report which were not available).
- UI: shots of Settings â€º Audio for both backends (Read them); a UI review follows (queue 3513a from templates/UIREVIEW-TEMPLATE.md).
Internal only: never publish/share the ASIO build (planning/legal/ASIO-STATUS.md).

## Platform fit
- Reuses: AudioDeviceManager, device setup dialog, performance view
- Registers: audio.backend setting (validated)
- Specialised: Windows ASIO
- Tests: as above
- New shared pattern?: no
- Workflow: setting up an audio interface for recording
- Priority tier: Secondary
- Map: Settings â€º Audio rows
- Deviations from the board: none
