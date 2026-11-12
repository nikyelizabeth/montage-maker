# QA-1.6.10b report

Agent: Claude
Result: done (no critical/high open; two medium visual rows tracked in queue/3511y9c)

## Checks (real output, this session)
1. `npm run health:check`: "Health check OK: no new serious regression" (7 cycles, 2 boundary violations, 53 high-complexity fns vs baseline 54, duplication 0.47% vs 0.46%).
2. `npm run typecheck` clean. `npm test`: tests 3975, pass 3972, fail 0, skipped 3. `npm run build` OK. `npm run test:native`: tests 97, pass 95, fail 0, skipped 2 (real-plugin scan and real ASIO open, disabled by design).
3. `npm run qa:ui` pr matrix: 731 checks, pass 724, fail 2, untested 5, blocking 0, PASS. test/ui/baselines clean; no baseline refreshed.

## f1 "1 gap in coverage" badge (the QA-1.6.10 open item)
Cause was the qa:ui harness writing the f1 Today row non-deterministically (first process killed before localStorage flushes), fixed in 1ae4da62 (FIX-QA-1.6.9e). The Home / dialog / settings rows at 1920x1080@100 now pass; product code and fixtures were not at fault.

## The two failing rows (medium, visual)
music-light-1366x768@100 0.44% and music-mirage-1366x768@150 0.36% (limit 0.2%), region x11-243 y88-742. I re-ran `--only=1366x768@100`: music-light 0.44% again and music-mirage 0.38%, so it is stable, not flaky.
I read the app shot and the baseline. Difference table:

| element | baseline | app | verdict |
|---|---|---|---|
| transport buttons (rewind, play, loop) | greyed (disabled) | enabled | engine state |
| level meter + "-inf dB" | absent | shown | engine state |
| status line bottom-left | "Audio: unavailable. engine stopped" | "Audio: ready, 48 kHz" | engine state |
| everything else | same | same | none |

Cause: the baselines were shot with the native audio engine unavailable; on this machine (native service built) the engine is ready. Not a CSS or layout change and not a rendering regression, so medium. Baselines are not refreshed (rule: no refresh for an unexplained or environment diff). Fix is harness determinism, queued as 3511y9c.

## qa-engineer review (Sonnet)
Verdict: PASS justified with conditions. Conditions handled: rows re-run and diff inspected (above); follow-up queued; the 5 untested rows (login, live, capture, image, documents: "not present in this build", no command/flag yet) are listed here as tracked untested items, not blockers. FLAKY.md: no test failed-then-passed this session, so no entry.

## Follow-up
planning/queue/3511y9c-FIX-QA-music-engine-state.md. PREP-1.6.10 may be re-queued by the manager (plugin tasks 3530a/b/c, 3540a, 3550a, 3520c remain the manager's scope decision).
