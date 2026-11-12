# Original task text (saved before split, 2026-11-11, claude-opus)

Id: DAW-ASIO2b-real-driver-roundtrip-channels-shots (queue/3513b), Release 1.6.11, Lane A, Size medium, Model opus.
Depends: DAW-ASIO2-device-buffer-latency (3513, partial).
Owns: native/audio-service/src/DeviceSession.h, native/audio-service/src/Main.cpp (ASIO paths only), native/audio-service/test/device_test.cpp, src/shared/audioDevices.ts, src/main/audioDevices.ts, src/renderer/src/components/music/AudioDeviceSetup.tsx, src/renderer/src/store/audioDriverSettings.ts, test/asioDevices.test.ts, test/native/audioAsioNative.test.ts, docs/spec/2026-11-09-asio-integration.md, docs/help/music/devices.md (+ images), planning/app/checks, planning/reports
Must-not-touch: WASAPI behaviour (parity), release/publish scripts, saved project format (G4), RtEngine render path, release builds' JUCE_ASIO=0

Goal: finish the parts of DAW-ASIO2 (spec §4, §5, §10, §11) that need the real driver or UI evidence. Internal only.

1. Real driver open (QUIET mode, Focusrite USB ASIO) at the driver's current rate + preferred buffer; open/tone/close + 60 s xrun count; matrix row. Driver version from the owner.
2. Channel names (§4) for the open ASIO driver (max 32 x 64 chars); Settings › Audio shows them (shared Select, existing bitmask rules; first two outputs + first input default). Fake-device native test + TS parse test.
3. Measured round trip (§5): explicit "Measure round trip…" action (secondary tier), impulse through a physical loopback, cross-correlation, stored per profile + backend + driver + buffer + rate; compensation prefers it; "Measured" vs "Reported"; without loopback "no loopback signal found", nothing stored. Pure tests with synthetic delays (0, 37, 480, noise) + null-device path measuring an injected delay; real loopback "untested" unless the owner connects a cable.
4. Shots: Settings › Audio, 7 themes x 1366x768 + 1440x900, WASAPI + test-hook ASIO fallback notice / Use WASAPI / Driver settings…; planning/app/shots/asio2b-*.png; help image; difference table vs docs/spec/ux-guidelines.md.
5. Report + log; queue/3513b1 UI review next.

Manager decisions: listing never loads an ASIO driver; crashed driver skipped per session (persist only if cheap); saved choice stays asio after fallback; Win32 pump only while ASIO is open; audio.backend = saved choice backend field; compensation uses driver-reported latency, measured replaces it only when present.
