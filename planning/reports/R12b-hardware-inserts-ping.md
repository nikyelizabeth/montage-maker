# 3715c1 HW: real round-trip ping for hardware inserts (owner-attended)
Agent: claude-opus
Result: done (exclusive PASS; shared mode FAILS alignment, follow-up 3715c1a)
Journey status: no journey stage changed (hardware evidence only; no product code changed).

## Conditions
- Owner-attended (manager note 14:57 PT 2026-11-18: Scarlett present; 14:58 PT: loopback Output R -> Input 2 plugged). No device, gain, INST, Focusrite Control or driver changes.
- QUIET created by this task; waited for LANE-B-IDLE (LANE-C-IDLE present) before measuring; QUIET marked FINISHED afterwards (manager moves it).
- Device: Focusrite Scarlett Solo 3rd gen, output "Speakers (Focusrite Usb Audio)", input "Analogue 1 + 2 (Focusrite Usb Audio)", 44100 Hz, service protocol 42 (juce-9.0.5).
- Tool: new check `planning/app/checks/hw-insert-ping-scarlett.mjs`, run as `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-ping-scarlett.mjs 10 <backend> <buffer> 3` (HW-LOCK held by hw.ps1).
  1. Ping x10: `measureRoundTrip outputChannel 2, inputChannel 2` = exactly the hardware insert's ping on send Output R / return Input 2.
  2. Null/alignment test, real-time bounce x3 (`bounceArm` + transport play, same path as the app's real-time bounce): track `hw` = 10 clicks at irregular spacing (amp 0.25), centre pan, hardware insert kind 17 params `[2, 2, <median ping>, 0, 0, 1]` (mono: send Output R, return Input 2); track `dry` = the same clicks, pan hard left, no insert. Monitor section gain 0 so the speaker pair carries only the insert send (no loop through the cable). In the bounce R = return only, L - R = dry only (PDC-delayed by the reported latency). Pass = return response at lag 0 +-1 sample against the dry click, for the summed correlation AND every single click.

## Results
### WASAPI exclusive, buffer 1152 (the Solo's measured clean minimum) -- PASS
File: planning/hw-results/HW-INSERT-PING-3715c1-wasapi-exclusive-1795048196217.json
| check | value | verdict |
|---|---|---|
| pings found | 10/10, all 10127 samples (229.637 ms), spread 0, confidence 0.921 | PASS |
| getPdc totalSamples | 10127 (= measured round trip) | ok |
| dry click offsets | 10127 for all 10 clicks, all 3 bounces | ok |
| alignment lag (summed corr) | 0 (fractional -0.129) in all 3 bounces | PASS (within 1 sample) |
| per-click return peak lag | 0 for 10/10 clicks in each of 3 bounces | PASS |
| null residual (aligned windows) | -55.8 / -55.9 / -55.9 dB | PASS |
| return level | -10.5 dBFS peak, polarity same | ok |
| bounce complete / broken | complete, not broken (3/3) | ok |
| xruns (engine counter, cumulative) | 22 -> 27 -> 36 over the run, callbackOverruns 0 | note (did not break any bounce) |

### WASAPI shared, buffer 441 (the app default backend) -- FAIL
Run 2 file: planning/hw-results/HW-INSERT-PING-3715c1-wasapi-shared-1795048153290.json
| check | value | verdict |
|---|---|---|
| pings found | 6/10 (4 came back silent: recorded peak 0.0015) | FAIL |
| ping values | 9997 x4, 10085 x2 (spread 88) | FAIL (not stable) |
| alignment lag (summed corr) | 88, 0, 0 (bounces 1-3) | 2/3 within 1 sample |
| per-click return peak lag | b1 [88,88,441,88,88,88,0,0,0,0]; b2 [88,441,88,0,0,0,0,0,-353,-353]; b3 [88,0,0,0,-353,0,-353,0,88,88] | FAIL |
| null residual | -2.6 / -2.3 / -2.4 dB | FAIL |
| xruns / callbackOverruns | 0 / 0 | the jumps are not counted as xruns |

Run 1 file (same setup): planning/hw-results/HW-INSERT-PING-3715c1-wasapi-shared-1795048087801.json: pings 9/10 found, 9641 x5 and 9994 x4 (spread 353), 1 silent; its bounce did not run (my script read 65536 frames per bounceRead; the service caps at 4096: "frames out of range"; fixed before run 2).

Reading: in shared mode the input stream's position relative to the output stream jumps during one open stream, in steps of 88, 353 and 441 (= one buffer; 88 + 353 = 441) samples, and some pings are lost entirely. The engine's xrun counter (after the 2f shared-mode filter) reports 0 for these. A hardware insert can therefore not be compensated reliably in WASAPI shared mode on this device; in exclusive mode it lines up to the sample and nulls to -55.9 dB. The earlier HW-SCARLETT-2d shared measurement (9547 samples) fits the same drifting picture.

Other observations: the ping's recorded peak is 1.0 (the loopback at the owner's input gain clips the ping burst on Input 2; detection still at confidence 0.921; gain was not touched). Round trips are ~10k samples (~227-230 ms) in both modes on this driver.

## Tests
No product code changed. Evidence-only plus one check script; no typecheck/unit test needed (the script is plain node, run 3 times above with real output).

## Commits
See CODEX-LOG line (report, check script, 3 result JSONs, STATE, follow-up).

## Deviations
- `planning/app/checks/hw-insert-ping-scarlett.mjs` is outside the task's Owns (test/**/hardwareInsert*, report, hw-results): hw.ps1 only runs checks from planning/app/checks, so the measurement tool had to live there. Tooling only, no product path.
- Also measured WASAPI exclusive (1152) besides the default backend, to separate a device/backend effect from an insert bug. Safest reading; no device setting changed (backend/buffer are the app's own open parameters).

## Follow-ups
- planning/queue/3715c1a-FIX-hw-insert-ping-shared-mode.md: make the ping repeat and refuse/warn on an unstable or silent result, and warn that hardware inserts need an exclusive/ASIO device on drivers like this; re-measure owner-attended.
- Dirty paths on entry (not mine, not committed): many planning/app/shots/*, planning/queue*/ deletions, planning/app/checks/ux-export-versions.mjs, planning/design/UX-ORGANISATION-MAP.md, planning/reports/FLAKY-CANDIDATES.md, planning/reports/UI-FEATURE-INVENTORY.md, planning/roadmap/DEFERRED-FEATURES.md, untracked Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/.
- Manager: planning/QUIET contains FINISHED; move it to planning/_to_delete/.
