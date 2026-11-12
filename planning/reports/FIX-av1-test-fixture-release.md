# FIX-av1-test-fixture-release

Agent: Claude
Result: done

## What / why
The two real-encode tests in `test/av1Cpu.test.ts` that read `planning/spikes/tm/videos/clip01.mp4` (the `.mp4`/`.webm` libsvtav1 loop and the libaom fallback test) now generate their source with FFmpeg lavfi (`-f lavfi -i testsrc2=size=1280x720:rate=30`, same `-t 3` / `-t 1` and scale filters). All assertions are unchanged. The third real-encode test already used lavfi. A header comment line says tests must never read planning/.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/av1Cpu.test.ts`: tests 9, pass 9, fail 0, skipped 0 (libaom test ran and passed: "AV1 libaom encode: 1 s 640x360 in 1768 ms").
- `npm run typecheck`: clean.
- `npm test`: tests 3976, pass 3973, fail 0, skipped 3.

## Follow-ups (not changed): default tests that read planning/ paths
Both files are tracked in git, so they exist in a clean checkout of develop, but they still couple tests to planning/:
- `test/archPerfBudgets.test.ts:8` reads `planning/app/shots/arch-perf-baseline.json`.
- `test/combinedJourney.test.ts:6` imports `../planning/app/checks/lib/avsync.mjs`.
`test/vor.test.ts:12` already guards its planning script check by existence. `test/j2kProbe.scratch.test.ts` is an untracked scratch file (not mine, not committed).

Commit: see git log.
