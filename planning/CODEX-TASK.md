# Task

Status: done
Model: sonnet
Agents: claude
Id: FIX-av1-test-fixture-release
Release: 1.6.9 (release blocker, manager 2026-11-12 04:27)
Lane: A
Size: small
Depends: none
Owns: test/av1Cpu.test.ts
Must-not-touch: everything else

## Goal
The 1.6.9 release (release-auto.ps1) stopped: `npm test` in the clean main checkout failed 1 test (log planning/logs/npm-test-1.6.9-20261112-042206.log, 3931 pass / 1 fail):
`test/av1Cpu.test.ts:103 real encode: libaom fallback ... makes a decodable AV1 clip` -> FFmpeg "Error opening input ... planning\spikes\tm\videos\clip01.mp4: No such file or directory".
Cause: the three real-encode tests read `planning/spikes/tm/videos/clip01.mp4`, which exists only in dev worktrees (planning/ is not in the repo). In the release checkout the svtav1 tests skipped (that FFmpeg had no libsvtav1) but the libaom test ran and failed.

Fix: make all three real-encode tests independent of planning/: generate the source with FFmpeg's lavfi (e.g. `-f lavfi -i testsrc2=size=1280x720:rate=30` with the same -t durations), no file fixture. Keep every assertion. Never make a test depend on planning/ again (add one line to the test file's header comment).

## Checks
- `node --import ./test/ts-hooks.mjs --test test/av1Cpu.test.ts` passes here, and passes with the clip folder temporarily unavailable is NOT required to simulate; instead grep that test/ has no other `planning', 'spikes'` / planning/ path reads in tests that run by default (list any found in the report as follow-ups, do not change them).
- Full `npm run typecheck` + `npm test`. Commit "1.6.9 release: FIX-av1-test-fixture-release ... (Claude)". Report planning/reports/FIX-av1-test-fixture-release.md, Status: done.
