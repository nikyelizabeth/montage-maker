Task: QA-1.6.6 · Result: partial (gate FAILED: release blockers found; no product code changed)

See planning/REPORT.md at the time of writing. Summary:

Checks: typecheck clean; npm test 2 failures (both stale tests: test/detachedParity.test.ts:20-27 expects `arrangement` disabled; main-wiring regex for `beforeLock` no longer matches after `stopRecordingSafely('lock')` was added at src/main/index.ts:2414). Build not run.

Release blockers (senior-engineer + qa-engineer):
1. shutDown()/before-quit (src/main/index.ts ~2634/~2692) never call stopRecordingSafely; recording loss risk on quit.
2. 'logout' stop reason never wired.
3. Plaintext takes survive enabling encryption (src/main/audioIpc.ts:108); policy decision needed.
4. Journal rebuild (recordingStore.ts:480) writes protected:false.
5. No CPU/memory numbers for 1.6.6 scope (only DAW-B3 rtSoak).
6. Two stale tests keep the suite red.

Unverified: project-format validation/migrations, plugin security, Journeys 5/6/7, multi-monitor saved layouts, hidden/private/decoy pop-outs, ENOSPC, real-hardware multichannel, packaged-build binaries, CPU/memory.

Manual checks needed: force-kill recovery (also protected profile, quit/sign-out while recording), two-monitor detach/relaunch, decoy/private pop-out leaks, 30+ min multi-input soak with numbers, real hardware, packaged build, Journeys 2/5/6/7.
