# CODEX-REPORT: FIX-builtin-limiter-overload-ceiling
Agent: claude-opus
Result: done

Journey status: song with built-in effects 21/21 in the app; stress stage (master limiter alone, ≈ +11 dB overload) now INFO at -1.063 dBTP (was FINDING -0.69). No journey stage regressed.

Cause: `Chain::process` faded each newly set-up insert in from dry over 256 frames; a fresh export sets every chain up anew, so the unlimited input leaked past the ceiling at the start (headless worst case +7.91 dBTP). The limiter processor alone always held -1.050 dBTP.
Fix: a newly set-up limiter starts at its target dry/wet (limiter only; other inserts keep the fade-in). No format, preset, latency or allocation change.

Tests: dspEngine (mm-dsp-test) pass, overload case -1.050 dBTP chain + processor, TP limiter CPU 1.294 % at 48 kHz/128; test-rt ALL PASSED (offline == real-time diff 0, add/remove click-free); test-native 120 tests 118 pass 0 fail 2 skipped; npm test 4716 tests 4710 pass 0 fail 6 skipped; typecheck + build ok; MAP regenerated.

Full report: planning/reports/FIX-builtin-limiter-overload-ceiling.md
