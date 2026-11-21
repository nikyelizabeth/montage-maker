# R12b-surround-soak — surround master RT soak vs stereo
Agent: claude-opus
Result: done

Re-promoted 2026-11-20 (claude-opus): all work is on HEAD (5a5ea2b7c is an ancestor of HEAD, `git merge-base --is-ancestor` exit 0). The log planning/spikes/surround-soak/soak-2026-11-16.log still reads `SURROUNDSOAK result: PASS: surround xruns+overruns 0 vs stereo max 0`. Soak not re-run (it needs QUIET and the verified result stands); no stale planning/QUIET present. No code change.

## What / why
The RT soak owed by R12b-surround-engine-ui and R12b-surround-lanes: does a 5.1 master with surround panners and moving surround automation lanes add xruns compared with the same project on a stereo master? No code changes (native/ and src/ untouched).

## How
- QUIET: created planning/QUIET, waited until the runner wrote planning/LANE-B-IDLE and planning/LANE-C-IDLE (both present before the soak started).
- Tooling: the existing real-device soak (test/native/audioRtDeviceSoak.test.ts) has no surround option, so the same method was copied into `planning/spikes/surround-soak/surroundSoak.test.ts`. It uses the real audio service, the default output device and the service's default worker count. The graph and automation go through the real `setGraph` / `setAutomation` (automationParts) requests.
- Fixture (synthetic, same as the device-soak project): 16 sine tracks, loop 5 s.
  - Stereo runs: no masterFormat.
  - Surround run: `masterFormat: '5.1'`, every track has a surroundPan (azimuth spread round the circle, spread 0.3, width 60, LFE 0.5 on every 4th track), 4 tracks with continuous `surroundAzimuth` lanes (triangle 0→1→0 per loop, a point every 0.25 s, phase-shifted) and 2 tracks with `surroundSpread` lanes.
  - Decision: I used this synthetic project instead of a copy of planning/spikes/tm/*.montage.json. It is the load the earlier device soaks used, so the numbers compare directly, and the soak needs no project-to-graph conversion.
- Runs: stereo, 5.1, stereo, 300 s each, all on the same open device. The second stereo run shows whether background load drifted during the soak.

## Results (verbatim, full log: planning/spikes/surround-soak/soak-2026-11-16.log)
Device: wasapi-exclusive "Odyssey G95SC (NVIDIA High Definition Audio)" 48000 Hz, 144 frames. 128 frames is not offered; 144 is the smallest buffer this device offers.

| run | xruns | callback overruns | blocks (expected ~100000) | cpu peak |
|---|---|---|---|---|
| stereo-1 | 0 | 0 | 100230 | 12.09 % |
| surround-5.1 + lanes | 0 | 0 | 100257 | 14.69 % |
| stereo-2 | 0 | 0 | 100264 | 11.86 % |

`SURROUNDSOAK result: PASS: surround xruns+overruns 0 vs stereo max 0` — node test: tests 1, pass 1, fail 0 (911798 ms).

Surround costs about 2.7 percentage points of peak callback CPU (14.69 % vs ~12 %). It added no xruns.

## Notes / limits
- The default output on this PC is the monitor's HDMI audio, not the Scarlett. The Scarlett was not selected because device settings were not changed. The measurement is valid for the engine's cost; a Scarlett run can be made with the same script if the owner wants one.
- getEngineState has no per-callback worst-time field, so the `worstCallbackUs` column logged as 0. Worst-case load is covered by `cpuPeak`, the engine's own peak callback load.
- A first attempt asked for exactly 128 frames: "untested: no backend offers 48000/128" after 3.2 s, nothing opened. The script was changed to take the smallest offered buffer of at least 128.

## Commits
- this commit: spike script, log, report, log line, task done.

## Follow-ups
None.

## Manager: delete
- planning/QUIET (now contains FINISHED; the runner moves it).
