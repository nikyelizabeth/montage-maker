# CODEX-REPORT: UX-login-keypad-auto-unlock-setting

Agent: claude-opus
Result: done
Full report: planning/reports/UX-login-keypad-auto-unlock-setting.md

Journey: lock screen and Browser PIN unlock still complete; no stage regressed (in-app 28/28).
- PIN length (never the PIN) stored in vault.json at PIN setup and learned on the next successful PIN unlock for older vaults; exposed as `SecurityState.pinLength`, hidden while a decoy PIN of another length exists.
- Setting "Unlock automatically when the PIN is complete" (default on) in Settings › Security › Lock, stored in vault.options (readable while locked, changed only unlocked); one setting for the lock screen and the Browser pad.
- Shared SecretPad auto-submits once at the known length (same single unlock call as ✓/Enter; resubmit guard from the senior review); ✓ always shown.
- Tests: typecheck clean; full suite 3673 tests, 3670 pass, 0 fail, 3 skipped; build ok; all existing security/lockout tests unchanged and green.
- Follow-up: planning/queue/3495b1c1-UIREVIEW-UX-login-keypad-auto-unlock-setting.md (includes the missing Security-tab shot).
