# HW-SCARLETT-2e-exclusive-period-clamp-soak
Agent: Claude
Result: partial (cp1 + cp2 done with hardware evidence; xrun counter, input picker UI, 1 h soak -> queue/3499ulb-HW-SCARLETT-2f-xrun-counter-input-picker-soak.md)

## Journey status
N/A (hardware/engine task); no journey stage changed.

## cp1: exclusive callback cadence (Scarlett Solo 3rd gen, 44.1 kHz, no ASIO, not QUIET)
New mode `period` in `planning/app/checks/hw-scarlett-wasapi-sweep.mjs`: opens each buffer, reads the engine `blocks` counter over 8 s, frames per callback = rate x dt / blocks. Raw: `planning/hw-results/HW-SCARLETT-2-period-wasapi-exclusive-1794608575119.json` and `...-1794608625369.json`.

| requested | frames/callback | interval | xruns in 8 s |
|---|---|---|---|
| 132 | 681 | 15.45 ms | 518 |
| 256 | 679 | 15.40 ms | 520 |
| 512 | 679 | 15.41 ms | 317 |
| 1024 | 1173 | 26.6 ms | 88 |
| 1152 | 1155 | 26.19 ms | 0 |
| 1280 | 1281 | 29.04 ms | 2 |
| 1408 | 1407 | 31.9 ms | 2 |
| 1536 | 1535 | 34.81 ms | 1 |
| 1664 | 1668 | 37.82 ms | 0 |
| 1792 | 1802 | 40.85 ms | 1 |
| 1920 | 1931 | 43.79 ms | 0 |
| 2048 | 2057 | 46.64 ms | 0 |

The driver advertises a ~3 ms minimum (JUCE lists 132 upward) but delivers ~15 ms callbacks below 1024 frames; the device minimum for clean operation is 1152 frames (26.1 ms). callbackOverruns 0 everywhere (engine itself is fine). Single 8 s run per size, other lanes may have been active: 1-2 xruns at 1280-1792 are within noise.

## cp2: clamp
`src/main/audioDevices.ts`: `clampExclusiveBuffers` + table `EXCLUSIVE_MIN_BUFFER` (Focusrite USB Audio -> 1152), applied in `parseDeviceList` for backend `wasapi-exclusive` outputs only; never empties the list. Stored choices below the minimum are moved to the nearest listed size by the existing `nearestBuffer` logic in `src/shared/audioDevices.ts`. Native listing unchanged (JUCE gives no measured minimum).
Tests: `node --import ./test/ts-hooks.mjs --test test/audioExclusiveClamp.test.ts test/asioDevices.test.ts` -> tests 23, pass 23, fail 0. `npm run typecheck` clean.
Hardware: 2048 runs real time (cadence row above, xruns 0) and 1152 is the new smallest offered.

## Not done
- cp3 shared xrun counter (~15/s, no lost frames), cp4 UI input picker (IPC already passes `inputChannel`), cp5 A7 1 h soak (needs QUIET + LANE-B-IDLE) -> `planning/queue/3499ulb-HW-SCARLETT-2f-xrun-counter-input-picker-soak.md`.
- Exclusive 132..1024 on this device also shows near-every-callback xruns, so the shared-mode xrun counter issue is likely a separate JUCE counting behaviour; investigate in 2f.

## Re-promotion 2026-11-18 (Agent: claude-opus)
Result: done. The runner promoted this task again; every checkpoint is already committed and verified, nothing redone:
| cp | evidence |
|---|---|
| 1 device minimum period | 7a65b5087, table above (clean from 1152 frames) |
| 2 clamp + 2048 real time | 7a65b5087, audioExclusiveClamp/asioDevices 23/23 |
| 3 shared xrun counter | a9f767b63 (2f): 60 s shared 441 xruns 739 -> 0, xrunFilterNative 1/1 |
| 4 round-trip input channel | caf081f46 (2d) + 143cd6d8f (2f): roundTripInput 3/3, remembered per device |
| 5 1 h A7 soak | e751d2f12 (2g): PASS, xruns 0, overruns 0, recDropped 0, recGaps 0 |
No commands re-run this session (no code changed). QUIET was already marked FINISHED by 2g for the manager.

## Manager: delete
`native/audio-service/src/PluginHost.cpp.tail.txt` and `test/j2kProbe.scratch.test.ts` are untracked files that are not mine; left alone.
