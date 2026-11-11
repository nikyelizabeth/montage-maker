# CODEX-REPORT: RH-2c-network-allowed-loopback

Agent: claude-opus
Result: done

Journey status: no journey stage changes (native launcher + shared policy only; nothing in the app launches plugins yet).

Network-allowed plugin loopback gap (T3):
- Design (c) reviewed by senior-engineer: approve with changes, all taken.
- `Sandbox.h` `blockLoopbackFor` adds dynamic-session WFP block filters (package SID + loopback flag; connect + recv-accept, v4/v6) before resume. The result is reported in `Launched.loopbackBlocked`; `requireLoopbackBlock` fails closed.
- Measured unelevated: WFP refused (code 5), so the fallback is (b). `policy.ts` adds `NETWORK_ALLOW_WARNING` (says local services are reachable) and `loopbackStatusText`, and `allowNetwork` now requires the confirmed prompt.
- The elevated filter path is untested.

Tests:
- Policy tests: 17/17.
- mm-sandbox-test: ALL PASSED.
- npm test: 3790 tests (3787 pass, 0 fail, 3 skipped).
- test:native: 83 tests (82 pass, 0 fail, 1 skipped).
- typecheck, build and build:native ok; MAP regenerated.

Full report: planning/reports/RH-2c-network-allowed-loopback.md.
