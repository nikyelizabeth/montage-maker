# HW-SCARLETT-2c-loopback-and-exclusive
Agent: Claude
Result: partial

## Journey status
N/A (hardware evidence; no product code touched).

## Checkpoint 1: loopback — DONE (cause found)
- Cause of the -84 dBFS in 2b: **the engine test tone auto-stops 3 s after `testTone on`** (`native/audio-service/src/Main.cpp:2234`, `setTone`/`toneStarted` at 2156) and the 2b sweep armed it once per cell, so only the first 3 s of each cell carried signal and the level was read afterwards. It was not routing and not the cable.
- Routing in source (`Main.cpp:2396-2402`): the tone (440 Hz, -24 dBFS, `kToneLevel` 0.0631) is added to BOTH mix channels (L and R, same sample); output channel start is 0 (`outputChannelStart: 0` in openResult). So the tone cannot be generated on left-only or right-only through `testTone`; the "left only" hypothesis is ruled out, and separate L/R/both probes would need a graph/product change (follow-up).
- Probe (script mode `probe`, tone re-armed every 2 s, per-channel peaks from `recPull` float data), shared 441, 8 s: Input 1 = -93 dBFS (silent), **Input 2 = -18.8 dBFS** (no clipping). Cable Solo rear R -> Input 2 confirmed. JSON `planning/hw-results/HW-SCARLETT-2-probe-wasapi-shared-1794441037616.json`. No Focusrite Control/gain/driver change.

## Checkpoint 3 (partial): channel map, shared 9 min loop, exclusive 2048
| Cell | Secs | xruns | overruns | cpu max | rec got/expected | dropped/gaps | Input 1 | Input 2 | silent windows (Input 2) |
|---|---|---|---|---|---|---|---|---|---|
| shared 441 | 8 | 127 | 0 | 0.12% | 353,241 / 352,800 | 0/0 | -93 dBFS | -18.8 | 0/1 |
| shared 441 (A7 cell) | 540 | 8106 | 0 | 0.75% (peak 3.9%) | 23,816,205 / 23,814,000 | 0/0 | -91.7 | -18.8 (min window -18.8) | 0/107 |
| exclusive 2048 | 30 | 13 | 0 | 0.08% | 1,327,104 / 1,323,000 | 0/0 | -92.8 | -18.8 | 0/5 |
JSONs: `HW-SCARLETT-2-a7-wasapi-shared-1794441065441.json`, `HW-SCARLETT-2-probe-wasapi-exclusive-1794441610903.json`.
- A4 channel map: signal appears only on Input 2, 0 silent windows over 9 min, level stable (-18.8 dBFS, drift 0.0001 in peak over 540 s), no dropouts, no clipping. Frame count tracks wall clock (+2,205 frames over 540 s, i.e. within the 40 ms pull granularity: no drift trend).
- Shared xruns ~15/s: matches 2b finding 2 (counter fires in healthy shared mode; recDropped/gaps/lostFrames all 0). The counter's meaning should be clarified in a fix task.
- Exclusive 2048 comparison: 13 xruns / 30 s, record 100%, tone level identical.

## Checkpoint 2: exclusive pacing diagnosis
- Ruled out: CPU (<1%); callback overruns (0); Windows 15.6 ms timer tick — the service already holds `timeBeginPeriod(1)` for its lifetime (`RtThread.h:91`, `Main.cpp:2672`; the startup log line prints on/refused); lost capture frames (0).
- Evidence (2b table): delivered frames = ~65 callbacks/s x requested buffer for 132..352 (e.g. 132 -> 514,008 frames/60 s; 2048 -> real time). Callback rate is constant (~15.4 ms period) while the buffer shrinks. The exclusive path is JUCE's `createAudioIODeviceType_WASAPI(exclusive)` (`Main.cpp:1054`); we own no event loop.
- Most likely cause (hypothesis, not proven): the Solo's driver exclusive-mode device period is ~15 ms (min period reported by `IAudioClient::GetDevicePeriod`); JUCE requests the smaller buffer but the event fires once per device period, so the callback runs once per ~15 ms with only `buffer` frames. 
- Proposed fix task (product, not done here): query `GetDevicePeriod` in the engine's device-open path (or read JUCE's reported `getAvailableBufferSizes()` min), clamp/offer only buffers >= the device minimum period, and show the real minimum in the UI/matrix; then re-run A6 at that minimum. Needs the follow-up to confirm by logging callback timestamps (frames per callback vs interval).

## Not done
- A5 loopback latency/correlation: `measureRoundTrip` records Input 1 only (`Main.cpp:2397`, impulse on outputs 1+2) but the cable goes to Input 2, so it cannot measure here; a tone-on/off edge correlation would need an input selector in the product. Follow-up task: add an input channel parameter to `measureRoundTrip`.
- A7 1 h: only a 9 min cell. I cannot wait on a background run in this unattended mode (no sleep/Monitor, 600 s foreground cap) and rules forbid leaving a background process, so the 1 h run was stopped after starting. The script supports `a7 3600` for a run by a session/manager that can wait (`hw.ps1 check planning/app/checks/hw-scarlett-wasapi-sweep.mjs a7 3600 wasapi-shared 441`).
- Separate L/R tone probes (see checkpoint 1).
- Matrix cells in HW-SCARLETT-TEST-PLAN.md not edited.

## Manager: delete
- planning/QUIET (FINISHED written; move to _to_delete)
