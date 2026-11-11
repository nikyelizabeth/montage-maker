# DAW-ASIO2c-roundtrip-action-and-channel-choice — report

Agent: claude-opus
Result: done (cp1–cp5 done; cp6 real loopback: untested, no loopback cable; Record panel wiring of the measured value split to 3513bb)

Journey status: Music Studio device setup — no regression (harness 85/85, WASAPI parity checks pass); recording journey unchanged (takes still compensated by the driver report until 3513bb).

## What / why
Spec §5 (measured round trip as a real action) and §4 channel CHOICE that DAW-ASIO2b left as facts only. Internal ASIO stays internal.

Touched modules: native audio service (`Main.cpp` device/null-device paths, `DeviceSession.h`, `test/device_test.cpp`), shared protocol (`audioProtocol.ts`, v10), shared device rules (`audioDevices.ts`), shared recording rules (`music/recording.ts`, compensation source only), main device controller (`main/audioDevices.ts`), main IPC (`audioIpc.ts`, one route), preload (one route), main storage (`storage.ts`, one new AppFile — see Deviations), renderer `AudioDeviceSetup.tsx` + store helper (`store/audioDriverSettings.ts`, see Deviations), harness `planning/app/checks/asio2b-audio-settings.mjs`, docs (spec §12/§11, help devices.md + 2 images), MAP.

- cp1 native: protocol 10 `measureRoundTrip`. No fields = measure; `offset` = read a further chunk (Codex decision: the 64 KiB JSON reply limit cannot carry 1 s of float audio, so the recording comes back in 8000-frame base64 float32 chunks; still one request type). The impulse is `mmdev::roundTripImpulse` (same formula as `makeImpulse(64)`; the native test compares the recorded impulse with the TS one, max diff < 1e-6). `mmdev::RoundTripCapture`: audio thread uses atomics + preallocated buffers only, a busy flag keeps the control thread from touching buffers a callback uses; during the measurement mix, monitor and test tone are muted (nothing else reaches the cable, no monitor feedback). Control thread waits (pumps the ASIO message queue while waiting); a manual null clock is advanced by the control thread. Test hook `openNullDevice.loopbackDelayFrames` (0..4096, `--test-hooks` only) = simulated cable.
- cp2 main: `audio:measureRoundTrip` → `DeviceController.measureRoundTrip`: reassembles chunks (untrusted-reply checks), `findRoundTrip`, `storeRoundTrip` into the profile's app file `audioroundtrips` ({formatVersion:1, roundTrips}, encrypted with the profile like `audiodevices`); failure stores nothing; refused during an open take, without an open device, without an input. `audio:setup` reply carries the stored list (keeps it to one new route).
- cp3: `latencyIndicator(report, measured?)` uses `compensationSource`: Measured (same rate) wins → label "Measured round trip X ms"; else "Reported latency in … = X ms"; none without a device report. New `source` field.
- cp4 UI: "Round-trip latency" row shows "Measured: X ms (date)" / "Reported: X ms" / "not measured"; secondary shared Button "Measure round trip…" + ? tip "Connect output 1 to input 1 with a cable, turn monitoring off, then measure."; failure notice (warn tone) "No loopback signal found. Connect output 1 to input 1 and try again."
- cp5: `openDevice.outputChannelStart` (even, < 32, ASIO only; driver count checked at open → "output channel pair not available on this driver"), `mmdev::outputPair` bitmask; saved per profile in the device choice (absent = 0, so saved WASAPI choices and requests are byte-identical); `deviceState.outputChannelStart`; Settings › Audio "Output channels" = shared Select of the open driver's stereo pairs (disabled when there is one pair). Inputs unchanged ("all inputs open, first input = recording default").
- cp6: no loopback cable is connected (no owner note); matrix row says "Measured round trip (DAW-ASIO2c action exists): untested (no loopback cable)". No QUIET run needed.

## Commits
- b47aab03 cp1 (+ cp5 native/TS validation)
- 420b4fe4 cp2
- c9e2f930 cp3
- (final commit) cp4 + cp5 UI + docs + MAP + report

## Tests (real output)
- `npm run typecheck`: `> tsc --noEmit` (no errors)
- `node --import ./test/ts-hooks.mjs --test test/audioRoundTrip.test.ts test/asioDevices.test.ts test/audioProtocolV2.test.ts test/recording.test.ts`: tests 36 pass 36 fail 0 (after cp1); asioDevices alone after cp2: tests 18 pass 18 fail 0; recording + audioRoundTrip after cp3: tests 14 pass 14 fail 0
- native targeted: `measureRoundTrip (DAW-ASIO2c): null device with a simulated cable measures exactly the injected delay; no cable = no loopback` ✔ (0, 37, 480 exact; paced null without hook → no loopback; v9 client → "needs protocol 10"); `native device session: fake ASIO device tests pass` ✔ (pair bitmask 0b1100 opened; odd/out-of-range refused; capture at 0/37/480)
- full `npm test`: tests 3740, pass 3737, fail 0, skipped 3 (first run had 1 failure: UI-layer ratchet "AudioDeviceSetup.tsx view calls IPC directly 17 > 16" → fixed by the store helper; re-run green)
- `npm run test:native`: tests 82, pass 81, fail 0, skipped 1 (opt-in real-driver test, MM_ASIO_OPEN)
- `npm run build:native`: ok; `npm run build`: ok (electron-vite, built in 867ms); `npm run docs:map`: Generated docs/MAP.md (1657 inventoried files)

## In-app checks
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/asio2b-audio-settings.mjs 1366x768`: **85/85 ALL PASS** (first run 78/85: 7 harness-side failures — the notice text starts with its ⚠ glyph, and the scroll-back after the round-trip shot left the dialog scrolled; both fixed in the check, no product change).
Real WASAPI device on this PC (output Odyssey G95SC, input chosen by the check: Razer Barracuda X microphone, no cable): row "Reported: 20 ms" → Measure → "No loopback signal found. Connect output 1 to input 1 and try again." in warning tone, nothing stored. ASIO preview: "Output channels" Select ["Output 1 / Output 2"], value 0, disabled (one pair).
Shots read (all 7 themes): planning/app/shots/asio2c-roundtrip-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png; asio2b-asio-mirage-1366x768.png, asio2b-asio-rows-mirage-1366x768.png. Row, button, ? tip and notice readable in every theme; notice keeps warning tone in Light and HC.
Help images: docs/help/music/images/round-trip-no-loopback.png (new), asio-fallback-notice.png (refreshed: now shows the pair Select and Measure button).

## Board self-check
No board exists for the audio settings dialog (same as DAW-ASIO2b). Difference table vs the previous reviewed state:

| element | before (2b) | app now | status |
|---|---|---|---|
| Round-trip latency row | "not measured" always | Measured / Reported / not measured | fixed (cp4) |
| Measure round trip… | missing | secondary shared Button + ? tip | added |
| Failure text | — | warn Notice, exact spec text | added |
| Output channels | fact "Output 1 + Output 2 (in use)" | shared Select of pairs | changed (cp5) |
| Input channels | fact row | unchanged | — |

## Deviations (Owns)
- `src/main/storage.ts`: one new AppFile `audioroundtrips` (+APP_FILES) so the profile's measurements are encrypted with the profile and removed with its app data. Codex decision: the settings file is a typed/normalized AppSettings object; adding an untyped key there was riskier than a dedicated per-profile file.
- `src/renderer/src/store/audioDriverSettings.ts`: `measureRoundTrip()` helper so the view does not call IPC directly (UI-layer ratchet test).
- Two IPC needs, one route: the stored list rides on the existing `audio:setup` reply.
- `RecordInputs.tsx` (outside Owns) still calls `latencyIndicator(report)`: split to `planning/queue/3513bb-DAW-ASIO2d-record-panel-measured-compensation.md`; help says so truthfully.
- UI-FEATURE-INVENTORY.md is a command inventory; Measure is an in-dialog secondary action (no command), so no row.

## Follow-ups
- `planning/queue/3513ba1-UIREVIEW-DAW-ASIO2c-settings-audio.md` (UI review, Opus)
- `planning/queue/3513bb-DAW-ASIO2d-record-panel-measured-compensation.md` (Record panel uses the measured value)
- Owner: connect a loopback cable (Scarlett Solo output 1 → input 1) to measure the real round trip in QUIET mode.

## Risks
- The measurement plays one 64-sample click at −6 dBFS peak on outputs 1+2 of the open device (that is the feature). The harness check does this on the PC's real WASAPI output.
- Control thread blocks ≈1.2 s (rate-dependent) during a measurement; the audio thread is never blocked.
