## STATE (updated 2026-11-20 by Claude)
Last commit: 8dfcf246c SEC-suspend-wipe-harness-and-theme-check (Claude)
Done: cp1, cp2, cp3 (stale re-promotion; already done 2026-11-13, report planning/reports/SEC-suspend-wipe-harness-and-theme-check.md, Result: done)
Next action: none; task closed.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-suspend-wipe-harness-and-theme-check
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-suspend-wipe-bitlocker-status
Owns: test/, planning/app/checks/, docs/SECURITY.md, docs/help/settings/sleep-and-drive-encryption.md, src/renderer/src/components/SecurityExtras.tsx (disk-encryption row only)
Must-not-touch: keyring semantics, lock hook order, key formats; never change Windows settings

Remainder of SEC-suspend-wipe-bitlocker-status (report planning/reports/SEC-suspend-wipe-bitlocker-status.md).

Checkpoints
1. In-app harness check (one) that opens Settings > Privacy & security > Overview in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) and screenshots the "Windows drive encryption" row; row readable, button focus ring visible. Done when: screenshots reviewed (Read the PNGs) and a difference table is in the report. Copy one into docs/help/settings/images/ with `npm run help:shot` and reference it from the help page.
2. Opt-in real-hibernate harness `MM_REAL_HIBERNATE_TESTS=1` (owner-attended, skipped by default): in the packaged dev app, trigger suspend, after resume assert the app is locked and held keys are gone. Done when: the check is skipped without the env var and documented in SECURITY.md.
3. Full `npm test` and `npm run build` once before the last commit.

Manager decisions already made: lock-screen keeps orderly lock only; suspend wipes everything regardless of the folder sleep setting.
