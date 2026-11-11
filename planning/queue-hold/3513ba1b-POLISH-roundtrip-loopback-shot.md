# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-roundtrip-loopback-shot
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-ASIO2c-settings-audio-review
Owns: src/main/audioIpc.ts (test-hook block `audio:debugNull` only), src/renderer/src/components/music/AudioDeviceSetup.tsx, planning/app/checks/asio2b-audio-settings.mjs, docs/help/music/devices.md (+ images), planning/reports
Must-not-touch: native/, src/shared/audioProtocol.ts, saved project format, baselines, SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/asioDevices.test.ts; harness asio2b-audio-settings at 1366x768 + 1440x900; full npm test before the last commit

# Goal
Visual polish v5 leftovers of FIX-DAW-ASIO2c-settings-audio-review (single fix round, review-loop cap: held here, no new UIREVIEW).

## Platform fit
- Reuses: existing test-hook IPC (`audio:debugNull`), Audio device setup view, shared Popover confirm.
- Registers: nothing. Specialised: none. New shared pattern?: no.

## Checkpoints
1. Real-engine success shot (review row 6). The fix round shot "Measured: X ms (date)" through a renderer-only test-hook preview (`Preview measured round trip`), because the null-device loopback cable (`openNullDevice.loopbackDelayFrames`) is not reachable from the renderer without a src/main change. Add an optional `loopbackDelayFrames` to the `audio:debugNull` test hook (test hooks only, validated against MAX_LOOPBACK_DELAY_FRAMES) so that "Measure round trip…" → Measure on the test page measures the null device for real. Done when: a harness step shows "Measured: X ms" with X = delay / rate within 0.1 ms, shots asio2c-measured-real-<mirage|light|hc>-<size>.png Read, and the preview button is removed or kept only if still needed (record which).
2. Focus while measuring: the trigger is disabled during "Measuring…", so focus drops to the body after Measure. Keep focus on the trigger (e.g. aria-disabled instead of disabled while measuring, or move focus to the Round-trip value). Done when: a keyboard harness step shows focus inside the dialog after Measure finishes.

## Manager decisions (made in FIX-DAW-ASIO2c-settings-audio-review)
- Inline confirm is the shared `Popover` with render-function children; Measure runs only from its Measure button; Cancel/Esc play nothing; focus starts on Cancel.
- Texts name the open output via `roundTripText.ts` (`output N` = outputChannelStart + 1); main's NO_LOOPBACK_MESSAGE stays unchanged and is rewritten in the view.
- Output channels is a compact label-left fact (`<dt>` + `<dd>` Select, visually hidden label) next to Input channels.
