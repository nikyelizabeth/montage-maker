# RESEARCH-codec-sources-noprop-dll-quiet-headroom (3514ec3)

Agent: claude-opus
Date: 2026-11-11
Result: partial (CP3 loaded-song part done, null clock, not quiet; Scarlett/QUIET and CP1/CP2 blocked in agent sessions. Follow-up: planning/queue/3514ec3b-RESEARCH-codec-sources-noprop-dll-scarlett.md)

Journey status: no journey changed. Research only: no product code, export defaults, proxy codecs, binaries or FFmpeg build touched.

## Checkpoints

| CP | Status | Evidence |
|---|---|---|
| 1 Primary sources | **blocked: no web access.** `curl -sS -I ... github.com/electron/electron/releases/tag/v45.2.3` refused by the harness (dontAsk); no fetch tool in the session. | CODEC-ALTERNATIVES.md 3514ec3 status note |
| 2 No-prop ffmpeg.dll | **blocked: no web access** (zip cannot be downloaded) | benchmark doc §9 unchanged; matrix row 9 keeps the prediction |
| 3 Item 39 | **loaded-song part done** (null clock, not quiet, indicative). Scarlett + QUIET **not run**: `powershell -File planning/hw.ps1` is not an allowed agent command, lane B held `planning/HW-LOCK` (`lane=B ... what=check fix-browser-page-media-previews-formats.mjs`; `tasklist` to check the PID was refused), and QUIET cannot be removed by an agent | benchmark doc §8c-2; planning/reports/codec-headroom-song{8,32}-60s-notquiet.{md,json}, codec-headroom-song-smoke.{md,json} |
| 4 Report / matrix | done; no ranking or recommendation change | this file, CODEC-ALTERNATIVES.md status note |

## What changed
- `planning/app/checks/codec-headroom.mjs`: `--song <tracks>` (default 8; 0 = the old empty graph) builds N stereo 48 kHz WAV
  stems (moving tone + noise, SECONDS+10 s) with FFmpeg in `%TEMP%\mm-codec-headroom`, one audio track each with EQ +
  compressor (+ reverb on every other track), and loads them before every case through
  `window.api.audio.playback.sync(section, refs)` (the Music Studio's call), then locates to 0. `--real-device <id|name part>
  [--real-backend wasapi-shared] [--real-buffer 512]` opens a real output via `audio.devices` + `audio.open` like
  combined-e2e-journey's `openAudio`. Report meta now records clock, song and whether planning/QUIET existed.
- Benchmark doc §8c-2 (new table), CODEC-ALTERNATIVES.md 3514ec3 status note.

## Measurements (real output, i9-10900K 20 threads, null clock realtime, NOT quiet)
Command: `npm run codec:interop -- --headroom --seconds 60 --song 8 --tag headroom-song8-60s-notquiet` (and `--song 32`).
Every case: sync reply `{"ok":true,"loaded":8|32,"missing":0,"failed":0}`.

| Song | Case | Played s | overruns | late | missing | xruns | cpuPeak | rAF gaps > 50 ms | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| 8 | none | 59.968 | 0 | 0 | 0 | 0 | 0.0099 | 0 (14817) | - |
| 8 | h264-proxy | 59.984 | 0 | 0 | 0 | 0 | 0.006 | 1 (14898) | 1868 / 1 |
| 8 | utvideo-dec | 60.032 | 0 | 0 | 0 | 0 | 0.0043 | 0 (14903) | - |
| 8 | dnxhr-dec | 59.973 | 0 | 0 | 0 | 0 | 0.0042 | 0 (14906) | - |
| 32 | none | 60.016 | 0 | 0 | 0 | 0 | 0.0167 | 0 (14908) | - |
| 32 | h264-proxy | 60.021 | 0 | 0 | 0 | 0 | 0.0697 | 1 (14893) | 1868 / 2 |
| 32 | utvideo-dec | 59.995 | 0 | 0 | 0 | 0 | 0.0136 | 0 (14905) | - |
| 32 | dnxhr-dec | 59.984 | 0 | 0 | 0 | 0 | 0.0688 | 0 (14905) | - |

Reading: with a real 8/32-track mix, no audio deadline was missed in any preview case; worst single callback 7% of the
budget. Indicative only (busy PC, null clock).

## Tests
No product source changed (planning script + docs only), so typecheck/npm test were not required and not run. The changed
script was validated by running it (smoke 10 s + two 60 s runs above, all exit 0).

## Codex decisions
- No planning/QUIET created: the agent cannot move it away (manager decision in the task).
- The Scarlett was not opened: without hw.ps1 the hardware lock cannot be taken, and lane B held HW-LOCK.
- 32-track run added as a cheap stress row beside the 8-track song.

## Needs owner/manager (for 3514ec3b)
- Run the Scarlett command in QUIET mode (exact command in benchmark doc §8c-2 and the follow-up file).
- Web access, or the owner placing `ffmpeg-v45.2.3-win32-x64.zip` and the §7 source pages under %TEMP%.

## Follow-ups
- planning/queue/3514ec3b-RESEARCH-codec-sources-noprop-dll-scarlett.md (Scarlett/QUIET item 39, CP1 sources, CP2 no-prop DLL).
- Original task text saved: planning/roadmap/tasks/RESEARCH-codec-sources-noprop-dll-quiet-headroom-original.md.
