# R12b-low-latency-record-mode — report
Agent: claude-opus
Result: partial (cp1 done; cp2 main-process wiring done; visible toggle + help + shots -> queue/R12b-low-latency-record-mode-b.md)

## What and why
Low-latency record mode: while recording, the tracks being recorded (armed) and every track their signal reaches are no
longer delayed to line up with slower plugins elsewhere in the mix. Their sound reaches the master after only the plugin
latency on their own path; the rest of the mix keeps its exact alignment. Off restores the normal plan exactly.

Design (native/audio-service/src/Pdc.h `plan`, header comment):
- `TrackIn::live`. "Live path" = live tracks + anything their main output or sends reach. Live-path tracks get srcDelay 0
  and 0 on every outgoing edge, and never raise another track's arrival. Non-path tracks align among themselves exactly as
  before. `Plan::liveLatency` = largest own-path latency of a live path at the master.
- The master total M is the max over the LATEST content of every master sender (a live bus can also carry slower non-live
  content), so nothing reaches the master after M — the engine's master automation / follower invariant
  (RtEngine.h "content is not later than the master's") still holds. No live track = bit-identical plan (tested).
- Controller::setLowLatency(on, ids): re-plans and re-publishes the last spec (graph swap with the usual crossfade; the audio
  thread never waits, no allocation in render — tested). Error = old mode kept. Off drops ids.
- Record tap latency for master-bound tracks is now `out + master edge delay` (= total in the normal plan, the own path for
  a live path), so resampled takes stay placed right in the mode.
- Protocol 41 `pdcLowLatency { on, tracks }` (0..256 unique ids, same rules native + TS). Refused during a take (the take's
  alignment must not change under it); a no-op repeat is allowed. getPdc / pdcChanged carry `lowLatency`, `liveSamples`.
- Main: `PdcPoller.setLowLatency` (session state only, never saved): serialised sends, re-sent after a service restart,
  refusals returned to the caller, switched off at session end (dispose) = "safe restore on exit"; a relaunch starts off
  because nothing is persisted. IPC `audio:pdc:lowLatency` (never creates a session or starts the service; video-only
  projects never reach it). Preload `audio.playback.setLowLatency`.

Touched modules: native audio-service (Pdc.h, RtEngine.h Controller, Main.cpp protocol), shared/audioProtocol.ts,
main/audioPdc.ts, main/audioPlaybackIpc.ts, preload. Owns deviation: RtEngine.h / Main.cpp / audioProtocol.ts / audioPdc.ts /
audioPlaybackIpc.ts / preload are outside the literal Owns globs but are the only places the PDC plan and its protocol live;
changes there are limited to this feature. test/audioPdc.test.ts: two assertions updated for the two new notice fields.

## Measured latency (native pdc_test, engine render, 48 kHz)
Track "b" impulse at 1000 with a limiter (72 look-ahead), track "c" with a hosted plugin reporting 500, live track impulse at
2000 (optionally its own limiter). Identical for blocks 64 / 480 / 4096:

| mode   | live fx | live lands | live latency (samples / ms) | other track | graph total |
|--------|---------|-----------:|----------------------------:|------------:|------------:|
| normal | none    | 2500 | 500 / 10.42 | 1500 | 500 |
| low    | none    | 2000 |   0 /  0.00 | 1500 | 500 |
| normal | limiter | 2500 | 500 / 10.42 | 1500 | 500 |
| low    | limiter | 2072 |  72 /  1.50 | 1500 | 500 |

Device input/output latency comes on top in both modes (unchanged). Real service (null device): limiter on "b",
getPdc liveSamples = totalSamples (normal) -> 0 (low) -> totalSamples (off).

Not done here: a Scarlett / QUIET RT soak. The mode only changes which delays the planner hands to the existing graph swap;
the render path is unchanged (test:rt ALL PASSED, no allocation in render with the mode on). Hardware acceptance soak with
the owner present is listed for the follow-up's QA, not run.

## Tests (real output)
- `npm run test:pdc`: planner / parallel / sends / latency change / low-latency planner / engine measured / restore ->
  "all PDC tests passed".
- `npm run test:rt`: "ALL PASSED" (0, 1, 3 workers).
- `node --test test/lowLatencyRecord.test.ts test/audioPdc.test.ts`: 14/14 pass (wire rules, main session state, real
  service incl. refusal during a take and restore, native fixtures).
- `test/recEngine.test.ts test/resamplingRecord.test.ts`: 12/12 pass (tap latency formula change).
- `audioInserts, rtIsolation, native/audioRecordingNative, native/audioServiceV2`: 66/66 pass.
- `npm run build:native` ok; `npm run typecheck` clean.
- Full `npm test` (once, before the last commit): tests 5727, pass 5717, fail 0, skipped 10.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2. `npm run build`: ok.
- Also committed first, at the manager's request: docs/spec/2026-11-03-ui-command-map.md row for music.recordSource
  (a5b2edca6; test/commands.test.ts 29/29).

## UI self-review
No UI in this session (the toggle ships with the follow-up together with its help page and shots).

## Follow-ups
- queue/R12b-low-latency-record-mode-b.md: recorder toggle + live readout, Ctrl K `music.lowLatencyRecord`, help page,
  COVERAGE, harness shots (one combined task).
- Note on scope (decision recorded in the follow-up): software input monitoring bypasses the track graph (MonitorMix), so
  the mode matters for live sound that goes through the graph (instrument tracks, internal sources). No new automation
  command id was exposed.

## Decisions
- Refuse mode changes during a take instead of re-planning mid-take (safest: the take's placement never shifts).
- Session-only state (never in the project file): no format change, nothing to migrate.
