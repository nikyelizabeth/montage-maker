## STATE (updated 2026-11-11T11:45 by claude-opus)
Last commit: 6851d1e3 (parent); this task's single commit "DAW-ASIO2d cp1-cp3 ... (Claude)" follows it
Done: cp1, cp2, cp3
Next action: none (task done); real Scarlett loopback measurement stays untested until a cable is connected (QUIET mode)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see `git log --grep "DAW-ASIO2d cp1-cp3"`
Model: opus
Agents: claude-opus
Id: DAW-ASIO2d-record-panel-measured-compensation
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-ASIO2c-roundtrip-action-and-channel-choice
Owns: src/renderer/src/components/music/RecordInputs.tsx (latency source only), src/renderer/src/store/audioDriverSettings.ts, src/main/audioIpc.ts (one read route or setup field only), src/preload/index.ts (one route), test/recording.test.ts, test/asioDevices.test.ts, docs/help/music/devices.md (+ images), docs/help/music/recording*.md, docs/spec/2026-11-09-asio-integration.md, planning/app/checks, planning/reports
Must-not-touch: native/, src/shared/audioRoundTrip.ts behaviour, saved PROJECT format (G4), WASAPI open path, release/publish scripts, release builds' JUCE_ASIO=0
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/recording.test.ts test/asioDevices.test.ts; full npm test + npm run build before the last commit

# Goal
DAW-ASIO2c made the measured round trip a real action and `latencyIndicator(report, measured)` prefers it (tested), but the Record panel (RecordInputs.tsx, outside 2c's Owns) still calls `latencyIndicator(report)` with the driver report only, so takes are still shifted by the Reported value. Hand the stored measurement for the OPEN setup to it.

# Checkpoints
1. The Record panel gets the measured row for the open backend + driver + buffer + rate (findMeasured over the profile's stored list; fetched through a model-layer helper, never `window.api` in the view: the UI-layer ratchet test must stay green) and re-reads it when the device state changes or after a measurement. Done when: a test proves the label switches to "Measured round trip X ms" and `compensationSamples` = measured samples for the same setup, and stays Reported for another buffer/rate.
2. Stop recording passes that compensation (already `latency?.compensationSamples`). Done when: test/recording.test.ts or a renderer test shows the take offset uses the measured value.
3. Help: remove the "the Record panel still lines takes up with the driver's figure for now" sentence from docs/help/music/devices.md; spec Â§12 "Not done yet" line updated. One harness check (Record panel latency label with a stored measurement), shot read.

# Manager decisions (already made in DAW-ASIO2c)
- Measurements live in the profile app file `audioroundtrips` ({ formatVersion: 1, roundTrips }), encrypted with the profile; not the project format.
- A measurement is used only for the same rate (latencyIndicator ignores a row with another sample rate) and key (backend + driver + buffer + rate).
- No device report (null clock / no report) = no compensation, even with a stored measurement.
- Real Scarlett loopback measurement stays "untested (no loopback cable)" until the owner connects a cable; run it in QUIET mode only.

# Platform fit
Reuses: audioRoundTrip.ts (findMeasured, compensationSource), recording.ts latencyIndicator, store helper pattern (audioDriverSettings.ts). Registers: none. Specialised: none. New shared pattern: no.
