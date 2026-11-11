# CODEX-REPORT: FIX-seamless-picker-to-keypad-handoff

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-seamless-picker-to-keypad-handoff.md

Journey: profile sign-in — picker -> keypad is now one screen. In the real app (picker spawning the profile process) the harness
check planning/app/checks/fix-seamless-handoff.mjs passes 7/7: no window gap (446 samples at ~18 ms, 0 empty), profile window bounds =
picker window bounds (1116x708, ±0 px), picker hidden 66 ms after the keypad window is shown, at most 2 taskbar-eligible windows only
during that overlap (one AppUserModelId), profile on the keypad stage. Picker now uses the same Mirage look + integrated title bar.
Way back (Choose another profile / sign-out) opens the picker in the profile window's place (unit-tested, not harness-run).

Tests: full suite 3592 tests, 3587 pass, 0 fail, 5 skipped; typecheck clean; build ok; MAP regenerated.
Fixed along the way: flaky sealed-backup assertion in test/restoreDrill.test.ts (2-byte marker in random ciphertext).
Follow-up: planning/queue/3495a21-UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md.
