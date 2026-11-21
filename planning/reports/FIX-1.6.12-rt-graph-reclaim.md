# FIX-1.6.12-rt-graph-reclaim (3716a3): graph reclaim vs audio-thread Swap (REVIEW-1.6.12-full H1)

Agent: claude-opus
Result: done

## What / why
`Controller::reclaim()` loaded `currentGen()` / `fadingGen()` once, before checking each graph's `applied` flag. If the audio
thread's Swap (`oldGen` store, `curGen = B`, `B->applied = true`) ran between those loads and the `applied` check, B looked
applied and unreferenced and was deleted while the audio thread was rendering it, a use-after-free on the RT thread.

Fix (native/audio-service/src/RtEngine.h, `Controller::reclaim`): for each graph, check `applied` first, then load current,
then fading (all seq_cst), which is the same order the automation reclaim already uses. Ordering argument (written in the code comment):
the audio thread stores curGen before applied, so once reclaim sees applied(g), curGen == g (or a later swap) is already
visible. A later swap stores oldGen = g before it moves curGen on, so reading current before fading cannot miss g while
g is still referenced. The swap protocol is unchanged (minimal change, per the manager's decision).

Test-only accessor: `Controller::ownsGen(gen)` (read-only, control thread) so the test can check that the current/fading
graph is still owned. It adds no hook inside reclaim and changes no production behaviour.

## Test (native/audio-service/test/rt_test.cpp, `testGraphReclaimRace`)
This is a stress test, not a deterministic seam (a seam would need a hook inside reclaim, which the manager decisions advise against).
- Audio thread: renders 16-frame blocks flat out and checks that every sample is finite and in range.
- Control thread, for 2 s: `setGraph` (alternating crossfade and cut swaps), then `reclaim()` in a spin until the swap
  applied. After every reclaim the engine's current and fading generations must still be owned. Generations only grow,
  so a freed graph can never legitimately be current or fading again: a miss means a referenced graph was freed.
- It runs inside the main suite at 0, 1 and 3 graph workers. `mm-rt-test.exe reclaimrace` runs it alone.

Evidence that it detects the bug: I temporarily put back the old load order, ran `npm run build:native`, then `npm run test:rt -- reclaimrace`:
```
graph reclaim vs audio-thread swap
  2 swaps, 1 audio blocks, 1 reclaimed-while-referenced
  FAIL: the stress published graphs (...rt_test.cpp:262)
  FAIL: reclaim never frees the current or fading graph (...rt_test.cpp:263)
2 FAILED
```
After restoring the fix and rebuilding:
```
graph reclaim vs audio-thread swap
  801981 swaps, 1140008 audio blocks, 0 reclaimed-while-referenced
ALL PASSED
```

## Checks
- `npm run build:native`: built (mm-audio-service, mm-rt-test and all test targets).
- `npm run test:rt` (full mm-rt-test): `ALL PASSED`. The new test reported 865298 / 825911 / 775124 swaps with 0 misses at 0 / 1 / 3 workers.
- `npm run test:native` (once, before this commit): tests 128, pass 126, fail 0, cancelled 0, skipped 2.
- No TypeScript changed, so typecheck and npm test are not needed for this native-only change.

## Commits
- (this commit) RtEngine.h reclaim ordering, ownsGen accessor, rt_test stress test, report, log, Status done.

## Notes
- `native/audio-service/src/PluginHost.cpp.tail.txt` is untracked. I did not create it, so it is not committed. Manager: delete if stray.
- No follow-ups.

## Re-promotion check (2026-11-20, claude-opus)
The task was promoted again after it was finished. Fix eadb9905f is an ancestor of HEAD (`git merge-base --is-ancestor`, exit 0).
`Controller::reclaim` on HEAD (RtEngine.h ~3729) still checks `applied` first, then current, then fading. RtEngine.h has changed
since then, so I rebuilt (`npm run build:native`: built, mm-rt-test.exe relinked) and re-ran the stress test:
```
> native\audio-service\build\Release\mm-rt-test.exe reclaimrace
graph reclaim vs audio-thread swap
  370906 swaps, 812614 audio blocks, 0 reclaimed-while-referenced
ALL PASSED
```
No code change. Result: done.
