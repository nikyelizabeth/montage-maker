# ASIO integration (DAW-ASIO1 spec, implementation DAW-ASIO2 / queue 3513)

Status: spec + opt-in build only (2026-11-11). Owner 2026-11-09 12:57: the Steinberg ASIO SDK 2.3.4 proprietary agreement is
signed by the owner and awaiting Steinberg's countersignature (planning/legal/ASIO-STATUS.md). Internal integration and
testing are allowed. **No ASIO-enabled build is published or shared until `planning/legal/ASIO-EXECUTED` exists.**
WASAPI stays the default and must keep working unchanged.

## 1. Build configuration

| Build | How | Result |
|---|---|---|
| Default / dev / release | nothing set | `MM_ENABLE_ASIO=OFF` passed explicitly, `JUCE_ASIO=0`. Settings › Audio lists ASIO as "not available in this build". |
| Internal opt-in | env `MM_ENABLE_ASIO=1` **and** `MM_ASIO_SDK_DIR=<SDK>\common` then `npm run build:native` | `JUCE_ASIO` = 1 + `JUCE_ASIO_USE_EXTERNAL_SDK=1` + `MM_ASIO_BUILD=1`; `iasiodrv.h` comes from the owner's SDK folder. |

- `scripts/native-asio-config.mjs` turns the environment into CMake arguments. Only the exact value `1` enables ASIO; a
  missing/invalid SDK folder (no `asio.h` + `iasiodrv.h`) or a non-Windows platform stops the build with a message instead
  of silently building without ASIO. Every configure passes `-DMM_ENABLE_ASIO=ON|OFF`, so a cached ON never leaks into a
  default build; the fast-path stamp records the ASIO arguments, so switching mode always reconfigures.
- `native/audio-service/CMakeLists.txt`: `option(MM_ENABLE_ASIO ... OFF)`, `MM_ASIO_SDK_DIR` cache path, CMake re-checks the
  SDK files (`FATAL_ERROR` otherwise). The value is written as `JUCE_ASIO=${MM_JUCE_ASIO}`: the file must never contain the
  literal enable text, because `planning/release-auto.ps1` refuses a release when it does (and forces `MM_ENABLE_ASIO` empty
  while `ASIO-EXECUTED` is absent).
- The SDK never enters the repository: `.gitignore` has `asiosdk*/`, `native/third_party/asiosdk*/`,
  `native/third_party/ASIO-SDK*/`; `test/asioBuildConfig.test.ts` fails if any SDK file (`asio.h`, `iasiodrv.h`,
  `asio.cpp`, `asiodrivers.*`, `asiolist.cpp`, `asiodrvr.h`) or SDK folder is tracked.
- JUCE 9.0.5 itself bundles ASIO headers (`JUCE/modules/juce_audio_devices/native/asio/`, Steinberg ASIO licence **or**
  GPLv3). We never compile them: default builds have `JUCE_ASIO=0`, opt-in builds use `JUCE_ASIO_USE_EXTERNAL_SDK=1`. Their
  presence in the vendored JUCE tree is a legal-packet item (planning/legal), not changed here.
- The owner's SDK on this PC: `native\third_party\ASIO-SDK_2.3.4_2025-10-15\ASIOSDK\common` (git-ignored). The folder also
  holds the signed agreement PDF: never open, copy or commit it.

## 2. Device-type selection model

Backend ids already exist in `src/shared/audioDevices.ts` (`BACKEND_IDS`) and `native/audio-service/src/Main.cpp`
(`kBackends`): `wasapi-shared`, `wasapi-exclusive`, `asio`.

- `asio` is reported `available: true` only when the service was built with `MM_ASIO_BUILD` **and** JUCE's ASIO device type
  lists at least one driver. Otherwise `available: false` with reason "not available in this build" (no ASIO build) or
  "no ASIO driver installed" (ASIO build, empty list). The reason string in Main.cpp is updated in 3513 to drop "agreement
  is not signed" (now: signed, awaiting countersignature) while keeping "not available in this build".
- One backend is active at a time (JUCE `AudioDeviceManager::setCurrentAudioDeviceType`). The chosen backend + driver name
  is remembered per profile (setting `audio.backend`, validated against `BACKEND_IDS`). A project never stores the backend.
- ASIO drivers expose one "device" per driver; input and output are the same driver (JUCE requires identical in/out names).

## 3. Buffer size and sample rate negotiation

- Offer only what the driver reports: `getAvailableBufferSizes()` (from `ASIOGetBufferSize` min/max/preferred/granularity)
  and `getAvailableSampleRates()` (probed with `ASIOCanSampleRate`). The existing UI range 16–16384 frames still bounds it.
- Default: the driver's preferred buffer size and the project/session rate if the driver can do it, else the driver's
  current rate with the existing sample-rate-mismatch message (resampling path unchanged).
- A request the driver rejects reverts to the last working setup and reports the driver's error text.

## 4. Channel mapping

- Input/output channel names come from `ASIOGetChannelInfo` (JUCE `getInputChannelNames`/`getOutputChannelNames`).
- Mapping uses the existing active-channel bitmasks; stereo pairs default to the first two outputs and the first input.
- Channels beyond the mapped set are not opened (lower driver load). Sample formats (Int16/24/32, Float32/64, LSB/MSB) are
  converted by JUCE; the engine stays float32.

## 5. Latency reporting

- Driver latency: `ASIOGetLatencies` → JUCE `getInputLatencyInSamples()` / `getOutputLatencyInSamples()`; shown in
  Settings › Audio as ms at the current rate.
- Measured round trip: the existing loopback test (output → physical loopback → input, impulse correlation) with the ASIO
  device; stored per profile + driver + buffer + rate, and used for recording latency compensation in preference to the
  driver-reported value (drivers often under-report). Shown as "Measured" vs "Reported".

## 6. Clock / rate change and driver reset

- ASIO host callbacks `kAsioResetRequest`, `kAsioBufferSizeChange`, `kAsioResyncRequest`, `kAsioLatenciesChanged` and
  `sampleRateDidChange` are handled by JUCE (`ASIOAudioIODevice::resetRequest` → device restart on the message thread).
- The service observes the restart through `AudioIODeviceCallback::audioDeviceStopped` / `audioDeviceAboutToStart` and
  sends the existing device-changed event so the renderer refreshes rate/buffer/latency. Transport stops; the project and
  any recording in progress are finalized safely (append-only recording, existing crash-safety path). No IPC, disk or
  lock waits are added on the RT thread.
- External clock source changes that alter the rate behave like a rate change (re-open at the new rate, mismatch message
  if it differs from the session).

## 7. Driver control panel

- "Driver settings…" button in Settings › Audio, shown only for `asio`, calls `ASIOControlPanel` via JUCE
  `hasControlPanel()` / `showControlPanel()` on the service's message thread. After it closes the device is re-queried
  (buffer sizes/rates may have changed).

## 8. Multi-client limits

- Most ASIO drivers are single-client: if another application holds the driver, `ASIOInit`/`createBuffers` fails. The
  error is reported as "The ASIO driver is in use by another application or failed to open" and the fallback in §9 runs.
- Only one ASIO driver can be loaded per process (ASIO limitation); switching drivers closes the current one first.

## 9. Failure fallback to WASAPI

- If the ASIO driver fails to load/open, disappears (device removed), or crashes during close (JUCE guards this), the
  service closes it and re-opens the previous working WASAPI setup (shared mode first). The renderer shows one clear
  message naming the driver and the fallback; the profile setting stays `asio` so the next start tries again, with a
  "Use WASAPI" action to switch permanently.
- Video-only projects still never start the audio service (unchanged).

## 10. Test plan

| Area | Test |
|---|---|
| Build config (done, DAW-ASIO1) | `test/asioBuildConfig.test.ts`: OFF by default, opt-in needs env + SDK files, explicit OFF arg, no literal enable text, no SDK file tracked, `.gitignore` rules. Native build both ways (default `npm run build:native`; opt-in configure + build of `mm_audio_service`). |
| Backend list | native/TS tests: `asio` unavailable reason in default build; available only with `MM_ASIO_BUILD` + a driver. |
| Fake device | native unit test with a fake ASIO-like `AudioIODeviceType` (reports buffer sizes, rates, latencies, triggers reset/rate change, fails to open) for §3, §5, §6, §9 without hardware. |
| WASAPI parity | existing soak:rt, test:native and journeys unchanged on the default build. |
| Real drivers | `soak:rt` with the ASIO backend when a driver exists (QUIET mode); round-trip loopback on the owner's Focusrite Scarlett Solo 3rd gen. |
| UI | Settings › Audio shots for both backends in every theme; UI review (3513a). |

## 11. Driver compatibility matrix

Fill in during 3513 with the installed driver version; never install or change drivers/firmware without owner approval.

Filled 2026-11-11 (DAW-ASIO2) by `test/native/audioAsioNative.test.ts` with the internal build (`mm-device-test asio-probe
<driver>`, one process per driver: the driver is loaded to read its lists, never opened/started, no setting changed). Driver
versions were not read (registry queries are refused in agent sessions): the owner reads them in the hardware session.

| Driver | Installed on dev PC | Loads | Buffers/rates reported | Latency reported vs measured | Reset handling | Notes |
|---|---|---|---|---|---|---|
| Focusrite USB ASIO (Scarlett Solo 3rd gen) | yes | yes, 2 out / 2 in (Output 1, Output 2 / Input 1, Input 2) | 16–1024 (step 16), preferred 512; 44.1–192 kHz | **opened** 2026-11-11 (DAW-ASIO2b, QUIET, `npm run test:asio:real`) at its current 44100 Hz / 512 frames in 243 ms: reported 24.1 ms in + 24.1 ms out; **0 xruns in 60 s (0/min)** with a 3 s test tone; closed cleanly. Measured round trip (DAW-ASIO2c action exists): untested (no loopback cable) | fake-device tested only | official QA device; driver version not read (owner) |
| Realtek ASIO | yes | yes, 2/2 | one size only, and it changed between runs (1024, then 496); 44.1–192 kHz | not opened | — | onboard audio; fixed-size driver |
| FL Studio ASIO | yes | yes, 2/2 | 256–4096 (step 16), preferred 512; 22.05–192 kHz | not opened | — | wrapper (Image-Line) |
| ASIO4ALL v2 | yes | **crashes the host process** (access violation 0xC0000005) while loading | — | — | — | why listing never loads a driver (§8); opening it kills the service once, then the session skips it and falls back to WASAPI |
| Focusrite Thunderbolt ASIO, Ableton Move, Ableton Push, KATANA, Maschine MK3 | yes | yes, 0 channels | none (device not connected) | — | — | registered, hardware absent |
| FlexASIO | no | — | — | — | — | not installed; not installed by us (owner rule) |
| No driver | n/a | n/a | n/a | n/a | n/a | `asio` shows "no ASIO driver installed" |

## 12. Implementation (DAW-ASIO2, 2026-11-11)

- `native/audio-service/src/DeviceSession.h`: availability (§2), ASIO in/out pairing, negotiation from driver-reported lists
  and revert to the last working setup (§3), restart watch + reset reason (§6). Tested against a fake ASIO-like device in
  `test/device_test.cpp` (`mm-device-test`, `test/native/audioDeviceSessionNative.test.ts`).
- `Main.cpp` (ASIO only; WASAPI paths unchanged): `asio` type behind `MM_ASIO_BUILD`; listing never loads an ASIO driver
  (names from the registry; channels/rates/sizes only for the open driver); on a driver restart the control thread re-opens
  through the normal open path, stops the transport (queued command) and sends `deviceReset` + `deviceState`; the Win32
  message queue is pumped only while an ASIO device is open (JUCE's reset timer and the driver need it); protocol 9
  `deviceControlPanel` (§7) re-opens after a change.
- Main (`src/main/audioDevices.ts`): §9 fallback to WASAPI (shared) on a driver failure or disappearance (never during an open
  take); the saved choice stays ASIO; a driver that crashed the engine is skipped for the rest of the session.
- Settings › Audio: "Driver settings…" (open ASIO driver only), the fallback notice with "Use WASAPI", dropouts per minute.
- DAW-ASIO2b: §4 channel names for the OPEN ASIO driver only (`listDevices` `channelNames`, max 32 × 64 chars, blank →
  "Channel N"; `mmdev::channelNameList`, fake-device test + `test/asioDevices.test.ts`). Settings › Audio shows them as
  facts ("Output channels: … (in use)", "Input channels: … (first input)"). Choosing other channels is not offered yet: the
  service opens the first two outputs and all inputs (up to the recorder limit), and a channel choice needs an `openDevice`
  field + saved-choice field (follow-up). §5 pure part: `src/shared/audioRoundTrip.ts` (impulse, cross-correlation with a
  confidence check → "no loopback signal found", storage per backend + driver + buffer + rate in the profile, Measured
  preferred over Reported); tested with synthetic delays 0/37/480 + noise (`test/audioRoundTrip.test.ts`). The in-app action,
  native impulse capture and the null-device path are the follow-up.
- DAW-ASIO2c (protocol 10): §5 as a real action. `measureRoundTrip` (no fields = measure; `offset` = read a further
  8000-frame chunk of the last recording, base64 float32, so every reply stays under the 64 KiB JSON limit) plays the
  64-sample impulse (`mmdev::roundTripImpulse`, same formula as `makeImpulse(64)`; the native test compares the recorded
  impulse with the TS one) once on the open output pair and records input 1 for impulse + 1 s. Audio thread: atomics +
  preallocated buffers only (`mmdev::RoundTripCapture`, busy flag so the control thread never touches a buffer the callback
  uses); mix, monitor and test tone are muted for the measurement so nothing else reaches the cable. The control thread
  waits (manual null clock: advances it), pumping the ASIO message queue while it waits. Test hook: `openNullDevice`
  `loopbackDelayFrames` (0..4096, `--test-hooks` only) is a simulated cable; `findRoundTrip` measures exactly 0/37/480 through
  the real service, and without it silence comes back → "no loopback signal found". Main (`DeviceController.measureRoundTrip`)
  correlates, stores with `storeRoundTrip` in the profile's app file `audioroundtrips` (encrypted with the profile; settings,
  not the project format), stores nothing on failure, refuses during an open take, without a device or without an input.
  `latencyIndicator(report, measured)` uses `compensationSource` (Measured for the same rate wins, else Reported).
  Settings › Audio: "Round-trip latency" shows "Measured: X ms (date)" / "Reported: X ms" / "not measured"; secondary
  "Measure round trip…" with a ? tip; failure notice "No loopback signal found. Connect output 1 to input 1 and try again."
- DAW-ASIO2c §4 channel choice: `openDevice` `outputChannelStart` (even, < 32, ASIO only; the driver's count is checked at
  open: "output channel pair not available on this driver") opens that pair (`mmdev::outputPair`, fake-device bitmask test);
  saved per profile in the device choice (absent = 0, so saved WASAPI choices and requests are unchanged). Settings › Audio
  "Output channels" is a shared Select of the open driver's stereo pairs. Inputs stay "all inputs open, first input =
  recording default". `deviceState` reports `outputChannelStart`.
- DAW-ASIO2d Record panel: read-only `audio:measuredRoundTrip` (main re-reads the device state, looks up `findMeasured` for
  `roundTripKeyNow()`, returns the row or null; opens/measures/writes nothing). Model helper `watchMeasuredRoundTrip`
  (store/audioDriverSettings.ts) reads it on mount, on every `audio:state` change and after "Measure round trip…";
  RecordInputs passes it to `latencyIndicator(report, measured)`, and Stop hands `compensationSamples` to the take.
- Not done yet: measured round trip on the real Scarlett: untested (no loopback cable connected).
