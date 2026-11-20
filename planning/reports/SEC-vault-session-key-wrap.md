# SEC-vault-session-key-wrap
Agent: Claude
Result: done

## What
- cp1 (commit 8d40a0826): vault slab keys are masked under a per-launch session key, unmasked per operation and wiped. `test/vaultSlabWrap.test.ts` 2/2 pass (re-run this session: 2 pass, 0 fail).
- cp2: real-crash dump scans, run this session, no code change needed (hooks already existed):
  - main process: `hw.ps1 check planning/app/checks/sec-real-crash-dump-key.mjs main` -> run1 exit 3221225477, scan A 1 dump with key 0, marker cleared after restart, scan B 0 dumps, `PASS: no new dump holds the planted key`.
  - audio service + vault: `test/native/audioServiceCrashNative.test.ts` 5 tests, 5 pass, 0 fail ("real crash holding a planted key leaves no dump anywhere and no key in any new file"; vault: "dumps found: 0").
- docs/SECURITY.md already describes the session wrap; no edit needed.

## Not done / deviations
None. Renderer crash target of the same check was not re-run (not in scope).
