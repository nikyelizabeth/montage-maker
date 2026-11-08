# PQ-1 Crash reporting and diagnostics (1.6.7)
Agent: Claude (Sonnet 5.5)
Result: done

## What
- cp1 `logRedact.ts` + `diagnosticsLog.ts`: rotating, size-capped, redacted structured log (identity/profile/user/vault id keys dropped).
- cp2 `crashSetup.ts`: Electron crashReporter with uploadToServer false; native dumps only for the legacy role with no vault.json; uncaught/unhandled/render/child-process-gone logged.
- cp3 `crashNotice.ts` run marker + `diagnostics:previousRun` IPC + `CrashNotice.tsx` (calm next-launch notice).
- cp4 `diagnosticsBundle.ts` reviewable zip (preview = exact saved entries), Help > Report a problem, shared `DiagnosticsReportDialog.tsx`.
- cp5a audio-service `CrashHandler.h`: content-free native crash record (no minidump, no paths).
- cp5b not needed: the audio service has no logging calls (grep: no fprintf/cerr/cout/printf/OutputDebugString in native/audio-service/src), so no lock-free ring was added. If logging is ever added it must use a lock-free ring, never synchronous logging in the audio callback.
- cp6 zero-network static scan and protected-profile disk scan tests.
- cp7 help page `docs/help/report-a-problem.md`; cp8 test-hooks-only `MM_TEST_CRASH=main|renderer`.
- cp9 real-app forced crashes via hw.ps1: renderer crash logged plus Crashpad dump; main crash exit 3221225477 with forced-crash log line and dump; dialog screenshot `docs/help/images/report-a-problem.png`.

## Tests (final run)
- `npm run typecheck`: clean.
- `npm test`: tests 2352, pass 2351, fail 0, skipped 1.
- `npm run build`: ok.
- `test:native` audioServiceCrashNative: 2 pass at cp5a. Not re-run in the final pass.

## Limits
- Audio-service crash is proven by the native test, not by the full app.
- Untested: other platforms and hardware; Windows only.

## Follow-ups
None. A send endpoint remains a later owner decision.
