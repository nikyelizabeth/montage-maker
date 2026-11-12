# QA-reference-production-adverse-conditions (1.6.9)

Agent: claude-opus
Result: done
Commit: see CODEX-LOG line (single commit, `1.6.9 QA-reference-production-adverse-conditions: ...`)

## Journey status
Music Video reference production: no regression. Steps 1–7 have the same verdicts as the 2026-11-09 run. New adverse steps: 8 PASS, 9 PASS, 10 PARTIAL, 11 PARTIAL. Harness 58/58 checks passed.

| Step | Verdict | Evidence |
|---|---|---|
| 8. Missing file on reopen | PASS | Sync clip's Library object renamed away after save (copy kept in scratch), graceful reopen: project opens on its file; media entry `missing: true`; clips 2→2 and media 2→2 (nothing deleted); notice "1 file is missing. Use "Relink missing…" to find them."; music hash `e160ade7b3083d4a` unchanged; Library asset entry kept. File restored + reopen: missing cleared, video `f5c5f95d58d135f3` and music hash equal to the pre-rename hashes. Shot: planning/app/shots/combined-e2e-missing.png (MISSING tile, "Missing 1" filter, "Relink 1 missing…") |
| 9. Frame-rate change | PASS | 30 → 25 fps through the Export setup "Frame rate" select (options 24/25/30/50/60/120), dialog closed without exporting; render job exported to scratch: 25 fps, 6.0 s, H.264 + AAC; flashes 1.000/2.000 s, clicks 1.00002/2.00002 s → offset 0.0 ms (limit 40 ms); music hash unchanged. Shot: combined-e2e-fps25.png |
| 10. Device disconnect | PARTIAL | Paced null clock (`debugNull(2, {realtime:true})`), playing; `debugUnplug(false)` → `(true)`: app answers, main process alive, transport still playing (samplePosition 71680 → 454656), device state `closed` before/during/after, project hashes unchanged. The null clock has no device, so `debugUnplug` marks nothing: the disconnect/reconnect path is NOT exercised here (needs the real interface → 3462ic). Shot: combined-e2e-unplugged.png |
| 11. Deadline misses + memory | PARTIAL | 10.03 s playback from the Music Video studio on the paced null clock. Counters from the transport play/stop replies: callbackOverruns 0, lateCommands 0, missingFrames 0, xruns 0 over 2071 blocks (cpuPeak 0.0025). Memory before/after: renderer heap 20/20 MB, main process 133/134 MB, audio service 28/28 MB. Finding: engine `tracks: 0` while playing from the Music Video studio (the song is not loaded into the engine there) |

## What / why
1. Checkpoint 1: pure A/V-sync parsing moved from the harness into `planning/app/checks/lib/avsync.mjs` (`parseFps`, `parseFlashTimes`, `parseClickTimes`, `frameMs`, `pairFlashesClicks`, `inSync`). New `test/combinedJourney.test.ts` checks them on canned ffmpeg stderr (signalstats/silencedetect), including the one-frame tolerance at 25 and 30 fps, a flash smeared over two frames, and a missing click.
2. Checkpoints 2–5: new harness steps 8–11 in `planning/app/checks/combined-e2e-journey.mjs`. Each step runs in its own try (a harness error fails that step only). The Library object is always renamed back in a `finally`. Exports go to the scratch folder: the output folder is set again after the reopens. Shared code was factored out: `includeVideoSound()`, `exportNow()`, `reopen()`, top-level `snap()`.
3. The perf JSON now carries `audioDeadlineMisses` = the counter deltas (it used to say "unknown").

Touched: planning/app/checks/combined-e2e-journey.mjs, planning/app/checks/lib/avsync.mjs (new), test/combinedJourney.test.ts (new), docs/benchmarks/combined-reference-production.md, this report, planning/queue/3462ic-QA-reference-production-real-device.md (new). No product code.

## Tests (real output)
- `npm run typecheck`: clean (no output after `tsc --noEmit`).
- `node --import ./test/ts-hooks.mjs --test test/combinedJourney.test.ts`: tests 6, pass 6, fail 0.
- `npm run build`: built (main 2,567 kB, renderer 3,858 kB).
- Harness `node --import ./test/ts-hooks.mjs --test --test-timeout=580000 planning/app/checks/combined-e2e-journey.mjs`: final run `58/58 checks passed`, `✔ ... (147385ms)`, pass 1 fail 0.
  - Run 1 had 51/54 checks passing. The Export button selector missed in step 9 because the Music Video bar's button reads "Export" and has no test id; it is now found by its text. Step 10 required state `open`, but the null clock is always `closed`, so the check was corrected to "state back as before + transport still playing".
  - Run 2 had 57/57 checks passing, but its 25 fps export went to the dev output folder (see Manager: delete). The fix sets the scratch folder again; run 3 had 58/58.
- `npm test` (full): tests 3101, pass 3100, fail 0, cancelled 0, skipped 1.

## Findings (no fix tasks; capability gaps for 1.6.12 Combined unless noted)
- No ops-registry op for project frame rate or render settings: the fps can only be set through the Export setup or Settings UI (or the project file). An AI or automation path would need a `render.set`-style op.
- Engine `tracks: 0` while playing from the Music Video studio: the song is not loaded into the audio engine there, so the transport runs silent. This matches the earlier "song shown in Music Video Quick mode" and "song not mixed into the video export" findings.
- Correction to the first run: deadline misses ARE readable from the app API. The transport play/stop replies carry `callbackOverruns`, `lateCommands` and `missingFrames`. Only the `engineStats` event is not forwarded.
- After each reopen the "Recovered unsaved changes from your last session … Discard and open saved file / Keep changes" prompt stays open. The harness leaves it unanswered, and the live project is the recovered (autosaved) state. This is expected recovery behaviour, but a real user sees the prompt on every reopen after a session with unsaved changes.
- Step 10 disconnect path and step 11 on real hardware: need the Scarlett in QUIET mode, queued as planning/queue/3462ic-QA-reference-production-real-device.md.

## Manager: delete
- `C:\Users\nickh\Videos\Montage Maker Dev\e2e-music-video-25fps.mp4`: a 6 s test export from harness run 2 (dev output folder, not the stable `Videos\Montage Maker`). Agents cannot delete files.

## Deviations
- Checkpoint 1 said "harness still passes 35/35". The harness now has 58 checks, and all pass (the original 35 are unchanged and pass).
- Steps 10/11 used the paced null clock: no real device was opened (hardware runs only in QUIET mode, CURRENT-RULES).
- Working tree was not clean on entry (many modified planning/app/shots, planning/queue deletions, docs, `Testing/`, `test/zzScratchTheme.test.ts`, none mine). Those paths were left untouched and uncommitted.

## Follow-ups
- planning/queue/3462ic-QA-reference-production-real-device.md (queued, before 3496).
