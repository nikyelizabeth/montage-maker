## STATE (updated 2026-11-12T21:30 by claude-opus)
Last commit: (this commit) 1.6.11 native test: flood check waits for blocks instead of a fixed 100 ms (Claude)
Done: 1 (cause: Windows sleep_for rounding, no stall), 2 (bounded wait + not-stalled check), 3 (build:native, test:rt 3x pass, npm test 4300/4303 0 fail)
Next action: none — task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see `git log -1` (commit "1.6.11 native test: flood check waits for blocks instead of a fixed 100 ms")
Model: opus
Agents: claude-opus
Id: FIX-rt-flood-test-timing
Release: 1.6.11
Lane: A
Size: small
Owns: native/audio-service/test/rt_test.cpp

## Goal
Lane B's merge into develop is blocked by ONE test: rt_test.cpp:283 "queue stress and flood: audio kept running during the flood" (`CHECK (blocks.load() > 20, ...)`). In the integration runs it rendered only 8-9 blocks: the 10000 parameter commands finish in 0 ms, then the test sleeps a fixed 100 ms and expects > 20 audio blocks. On a loaded PC (other lane building/testing) the audio thread gets too little CPU in 100 ms. Failed at 0, 1 and 3 workers (logs: planning/logs/laneb-check-20261112-205315.log; lane B report planning/reports/FIX-laneb-integration-tests.md in the laneb worktree). This is a timing assumption in the test, not an engine bug, unless your investigation shows otherwise.

## Steps
1. Confirm: read the flood block (~rt_test.cpp:250-285). Check that the audio thread is not actually stalled by the flood (e.g. blocks before vs after the command burst).
2. Replace the fixed 100 ms sleep with a bounded wait: keep the audio thread running until blocks > 20 or 3 s elapsed, then check. Keep every real assertion (final values won, no allocation in the callback, blocks > 20). Same idea as the earlier rt timing fix 3499e4 (robust, not loosened).
3. `npm run build:native`, `npm run test:rt` 3x, then full `npm test`. Commit "1.6.11 native test: flood check waits for blocks instead of a fixed 100 ms (Claude)". Report planning/reports/FIX-rt-flood-test-timing.md.

## Rules
Test-only change; do not change engine code. No app windows.
