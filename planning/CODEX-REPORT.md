# CODEX-REPORT: DAW-ASIO2-device-buffer-latency

Agent: claude-opus
Result: partial (follow-up planning/queue/3513b-DAW-ASIO2b-real-driver-roundtrip-channels-shots.md, UI review 3513b1)

Journey status: unchanged. The default build has ASIO off, and WASAPI is unchanged (test:native 80/80 with the real WASAPI device).

Full report: planning/reports/DAW-ASIO2-device-buffer-latency.md.

Summary: ASIO backend in the internal build covers availability, the one-driver in/out rule, negotiation from the driver's lists, revert on refusal, driver-reset re-open with transport stop, protocol 9 driver settings window, WASAPI fallback in main (never mid-take; saved choice stays ASIO; crashing driver skipped for the session), and dropouts per minute. Listing never loads a driver, because ASIO4ALL v2 crashes its host on load on this PC. A fake ASIO device native test was added, and the driver matrix is filled for 9 registered drivers.

Tests: full npm test 3717 / 3714 pass / 0 fail / 3 skipped; test:native 80/80; typecheck clean; build ok; build:native ok (default OFF + internal opt-in in %TEMP%); MAP regenerated.
