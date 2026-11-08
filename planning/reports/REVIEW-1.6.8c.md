# REVIEW-1.6.8c
Agent: claude
Result: done (pending qa-engineer note below)

## CP1 qa:ui
- The "hang" in 1.6.8b was not a stall. The harness writes results.json only at its very end and the heartbeat counts files already in planning/app/shots/qa-ui (169 from the first minute because the PNGs are overwritten in place). The pr matrix takes about 803 s (see UX-qa-ui-high-triage-b), which is more than the 600 s foreground limit of this session, and 1.6.8b stopped it.
- Foreground runs now: `npm run qa:ui -- --matrix=smoke`, twice, each
  `harness timing (s): nav 59, shot 16, compare 1, axe 2, geometry 0, total 237`
  `harness: 144 results, 0 fail, 5 untested`
  `qa:ui: PASS (pass 143, fail 0, untested 5, blocking 0) -> planning/reports/qa-ui-1.6.7.md`
  Untested (not present in this build): login, live, capture, image, documents.
- The pr matrix was NOT run here (does not fit a foreground call). Last known pr result: 725 pass, 0 fail (UX-qa-ui-pr-baselines).
- `git checkout -- planning/app/shots/qa-ui` was refused (don't-ask mode); the qa-ui PNGs and results.json show as modified in the working tree (rewritten in place by the harness, not committed by me). The runner or next session should restore them.

## CP2 reviews
senior-engineer (MIDI input / lock IPC): verdict proceed, no blockers. `MidiPortInput.h` callback path clean (bounded stack copies, fixed MPSC queue, no locks/alloc/IO/IPC). `profiles:chooser` safe (no args, capped, other profiles' `protected` is null). Lock channels are marked allowWhenLocked and keep the sender check.
Low findings, deferred:
1. `profiles:switchFromLock` (index.ts:1321) checks `runningWork()` (jobs only); a live MIDI take is flushed by `invalidateAfterMidiFlush()` at line 1324 before `shutDown('logout')`, so the data path is covered; refusing while a take runs would be stricter. Deferred.
2. Reachable while locked with no credential (intended; reveals nothing). A failed `shutDown` is swallowed (`.catch(() => {})`) and the app still quits. Consider logging. Deferred.
3. Add a test that the chooser `avatar` string is size-bounded. Deferred.

## CP3 full checks
- `npm test`: tests 2912, pass 2911, fail 0, skipped 1.
- `npm run build`: ok (electron-vite, main/preload/renderer built).

## qa-engineer (once, at the end)
Verdict: ready to mark REVIEW-1.6.8 done, recording these:
- pr matrix not run (dialog/theme surface of D1-D4 is covered by the 9 fidelity shots from 70f4cbcb and 558168f8, not by smoke); the earlier pr result 725 pass / 0 fail predates the dialog changes. Deferred: run pr in the runner.
- The 5 untested features (login, live, capture, image, documents) are not in the build; 0 failures says nothing about them.
- The 1 skipped test in npm test was not inspected here; confirm it is not an encryption/recovery/recording test.
- Manual/packaged checks not done: lock-screen tile switch with an armed MIDI take, dialog button order and Cancel focus in the packaged app, high-contrast dialogs.
- `.catch(() => {})` on `shutDown('logout')` in switchFromLock is accepted for now.

## Not done
- pr-matrix qa:ui foreground run (time limit); the three low findings above; the packaged-app checks above.

REVIEW-1.6.8: done (no critical/high open).
