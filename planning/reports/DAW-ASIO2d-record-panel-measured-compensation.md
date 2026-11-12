# DAW-ASIO2d-record-panel-measured-compensation

Agent: claude-opus
Result: done

Journey status: Music recording journey unchanged in steps. A take is now shifted by the stored measured round trip for the open setup instead of the driver's figure. Video-only projects are not affected: the route is used only by the Music Studio Record panel.

## What and why
DAW-ASIO2c stored measured round trips and made `latencyIndicator(report, measured)` prefer them. The Record panel still called `latencyIndicator(report)` without the measurement, so takes were still placed using the Reported value. This task passes the stored row for the OPEN setup to the Record panel.

Touched modules (contracts respected: the view makes no new `window.api` call, main → shared only, no project format change):
- `src/main/audioIpc.ts`: new read-only route `audio:measuredRoundTrip`. It re-reads the device state, runs `findMeasured(roundTrips(), roundTripKeyNow())` and returns the row or null. It never opens, measures or writes.
- `src/preload/index.ts`: one route, `audio.measuredRoundTrip()`.
- `src/renderer/src/store/audioDriverSettings.ts`: adds `measuredFromReply` (untrusted reply → `normalizeRoundTrips`), `measuredRoundTripNow` and `watchMeasuredRoundTrip(cb)`. The watcher reads the row on mount, on every `audio:state` change and after "Measure round trip…", and ignores out-of-order replies. `measureRoundTrip()` now notifies `onRoundTripChanged` listeners.
- `src/renderer/src/components/music/RecordInputs.tsx`: keeps the transport latency report and the measured row, and derives `latencyIndicator(report, measured)`. Stop recording passes its `compensationSamples` as before. The hint line now reads "moved earlier by the latency shown below (your measured round trip, else the driver's report)".
- Docs: `docs/help/music/devices.md` drops the "for now" sentence and adds one paragraph on the Record panel line. In `docs/spec/2026-11-09-asio-integration.md`, the §12 "Not done yet" line is now just the real Scarlett loopback, and a 2d bullet was added. MAP regenerated.

## Checkpoints
1. Done. Test `DAW-ASIO2d Record panel: ...` (test/recording.test.ts) covers three cases:
   - The open key's row gives "Measured round trip 52.4 ms" with compensation 2310.
   - Another buffer, driver or backend, or no device, stays Reported (2126).
   - A row with the same key at another rate is not used.
   Bad replies return undefined.
2. Done. The same test passes `m.compensationSamples` to `recordingCommands`. The clip starts at 44100 − 2310 (the measured value, not the reported 2126).
3. Done. Help and spec are updated. Harness check `planning/app/checks/asio2d-record-latency.mjs` (real app, isolated data, real WASAPI device): **9/9 pass**.
   - The stored rows are SEEDED into the isolated profile's `audioroundtrips.json`, because this PC has no loopback cable and no input device. Measure refuses honestly ("Choose an input first…"), but the click still makes the panel re-read.
   - With a row for another buffer only (key: `wasapi-shared` | Odyssey G95SC | 480 | 48000), the panel shows "Reported latency in 0 ms + out 10 ms = 10 ms".
   - With the open setup's row, it shows "Measured round trip 61.2 ms".
   - Shot `planning/app/shots/asio2d-record-latency-measured-1366x768.png` was read: the recorder tools show "Measured round trip 61.2 ms" under Set up inputs.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/recording.test.ts test/asioDevices.test.ts`: tests 28, pass 28, fail 0.
- `test/architectureScaffolding.test.ts` (UI-layer ratchet): 6/6 pass.
- Full `npm test`: tests 3741, pass 3738, fail 0, skipped 3.
- `npm run build`: ok.

## Decisions / deviations
- Codex decision: I used a new read-only route instead of reusing `audio:setup`. `audio:setup` also resolves the saved choice and lists backends, which is too heavy for a panel that re-reads on every device change. The task's Owns allows "one read route".
- Codex decision: no UIREVIEW queued. The only visible change is the text of an existing readout line (same component, same place) and one reworded hint line. The 3513ba1a fix round for Settings › Audio is already queued.
- First harness run: 3 check-script assumptions failed (an input device exists, Measure says no-loopback), and the script called a non-existent `app.close`, so Electron stayed open until the task was stopped. Fixed the script: it uses `app.stop()` and treats either refusal as "nothing measured". Re-run: 9/9.

## Not done / follow-ups
- A real Scarlett loopback measurement is still untested (no cable). Run it in QUIET mode when the owner connects one.
