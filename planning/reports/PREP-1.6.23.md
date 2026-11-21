# PREP-1.6.23
Agent: Claude
Result: done

## What
- `package.json` and `package-lock.json` bumped to 1.6.23.
- `docs/help/whats-new.md`: new "Release 1.6.23: Capture engine core (first slice)" section from the CAP-* reports. It states that the native Windows game-capture binding is not in this cut (adapter and stub only, so game capture does not record yet), macOS/Linux capture is unverified, the 4K60 figures are estimates, and advanced time-lapse, Capture depth, Documents and live streaming are not in this release. Real-device recording evidence is still pending.

## Gate
- QA-1.6.23 was `partial` only for the `health:check` failure (2 new complexity functions outside capture); no critical/high capture, recording-safety or privacy finding. FIX-QA-1.6.23-health is `done`: `health:check` "Health check OK: no new serious regression".
- FIX-REVIEW-1.6.23-capture-guard `done` (REVIEW-1.6.23 HIGH fixed). REVIEW-1.6.23 left two MEDIUM items and a deeper commit sweep deferred (see its report).
- No libobs/GPL, no injection or anti-cheat workaround (CAP-game adapter decision: Windows Graphics Capture / DXGI duplication only).
- QA audit:release OK (no high/critical production advisories).
- No live install/uninstall run; no static installer inspection beyond the version files.

## Checks run
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts test/offlineHelp.test.ts test/whatsNewI18n.test.ts`: tests 11, pass 11, fail 0.
- Full `npm test` / `npm run build` not re-run here (docs and version only; QA-1.6.23 ran them: 6613 tests, 0 fail; release-auto runs both).
- Not re-run since the two FIX commits: full `npm test`; release-auto runs it.

## Follow-ups
None. Next: the runner's R-release-1.6.23.
