## STATE (updated 2026-11-10T10:05 by claude-opus)
Last commit: (this commit) 1.6.9 QA-reference-production-adverse-conditions: steps 8-11 + avsync helpers (claude-opus)
Done: 1, 2, 3, 4, 5, 6
Next action: none; follow-up planning/queue/3462ic-QA-reference-production-real-device.md (Scarlett, QUIET mode)
Failing: none (harness 58/58, combinedJourney.test.ts 6/6, npm test 3100 pass 0 fail 1 skipped, typecheck clean)
Files in progress (uncommitted): none of mine (pre-existing dirty paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: QA-reference-production-adverse-conditions
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-combined-project-end-to-end-journey (done; harness planning/app/checks/combined-e2e-journey.mjs exists, 35/35)
Owns: planning/app/checks/combined-e2e-journey.mjs, test/combinedJourney.test.ts (new), planning/reports, docs/benchmarks/combined-reference-production.md
Must-not-touch: product code (test + report only; real failures become numbered follow-up files before 3496, not silent fixes); scripts/journeys.mjs except the reference-production block; stable data
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/combinedJourney.test.ts; the harness run below

# Goal
Extend the Music Video REFERENCE PRODUCTION (owner 2026-11-09 15:57) with the adverse conditions the first run did not cover, and add a cheap unit test for its pure measuring logic. Report each new step PASS / PARTIAL / NOT AVAILABLE YET / FAIL with evidence.
Run the harness: `node --import ./test/ts-hooks.mjs --test --test-timeout=580000 planning/app/checks/combined-e2e-journey.mjs` (after `npm run build`). Not during RT soaks (planning/QUIET present from an active soak = wait).

# Checkpoints
1. Pure helpers out of the harness into planning/app/checks/lib/avsync.mjs (flash/click parsing of ffmpeg signalstats/silencedetect output, pairing, one-frame tolerance) + test/combinedJourney.test.ts on canned ffmpeg stderr text. Done when: the test passes (counts quoted) and the harness still passes 35/35.
2. Missing file on reopen: after save, rename the sync clip's Library object (copy kept in scratch), reopen. Done when: the project opens, the missing clip is reported as missing (not deleted), music section hash unchanged; restoring the file brings it back with the same video hash.
3. Frame-rate change: set the project to 25 fps through the existing render settings op/UI, export again. Done when: export plays at 25 fps and the A/V offset stays within one 25 fps frame (40 ms); music hash unchanged.
4. Device disconnect: `window.api.audio.debugUnplug(false)` then `(true)` during playback. Done when: no crash, audio state recovers or shows the standard notice, project hashes unchanged.
5. Deadline misses + memory: record audio deadline misses during a 10 s playback of the song in the Music Video studio from the existing status/meters API if exposed; else write "not measurable from the app API" (finding).
6. Report planning/reports/QA-reference-production-adverse-conditions.md + results row in docs/benchmarks/combined-reference-production.md; commit.

# Manager decisions (already made by QA-combined-project-end-to-end-journey, claude-opus)
- Audio-service crash is simulated by taskkill of THIS app's mm-audio-service.exe PID only (found via the electron main process with this run's --remote-debugging-port); never by image name (would kill other lanes' services).
- Render interruption = jobs.cancel on a running job; a hard kill of the FFmpeg child is not done (no per-app handle; killing ffmpeg.exe by name would hit other lanes). Recommendation only.
- Video sound is off by default (DEFAULT_AUDIO_MIX.panelsMute); the harness includes it through the mixer checkbox, the user's way.
- Missing capabilities (beat-synchronised video cuts, beat-anchored video events, song mixed into the video export, song shown in Music Video Quick mode) are findings for 1.6.12 Combined, not fix tasks.

# Commit rule
One commit per completed checkpoint group, subject `1.6.9 QA-reference-production-adverse-conditions: ... (<agent>)`, STATE updated before each commit.
