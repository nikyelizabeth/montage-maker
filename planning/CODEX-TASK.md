## STATE (updated 2026-11-20 by Claude)
Last commit: 6781d07ef SEC-suspend-wipe-harness-and-theme-check (Claude)
Done: cp1-cp4 (stale re-promotion; shipped by lane B commits b56fe4497 + d6f18b9d4, report planning/reports/R14-maintenance-center-layout-FIX.md Result: done; re-verified typecheck clean, maintenanceCentre+settingsSections 24/24 pass)
Next action: none; task closed.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: R14-maintenance-center-layout-FIX
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R14-maintenance-center-mount
Owns: src/renderer/src/components/MaintenancePanel.tsx, test/maintenanceCentre.test.ts, planning/reports/R14-maintenance-center-layout-FIX.md, docs/help/settings (maintenance page text and image only)
Must-not-touch: native/, src/main/ (IPC unchanged), any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium findings in planning/reports/UIREVIEW-R14-maintenance-center-mount.md. Size small: self-review in the same task (desktop-mode 1366x768 shot + short difference table in the report). Do NOT queue another UIREVIEW (review-loop cap).

## Checkpoints
1. Layout order: summary status, then Repair card, then a "Developer details" section (collapsed by default) holding the latest-report excerpt, raw headings, "Open report" and report path. Done when: test asserts Repair card precedes the details block and details is closed by default; Repair buttons visible without scrolling at 1366x768 in the shot.
2. Copy: drop `npm run ...` wording from user-facing text (keep inside Developer details); plain labels for report counts (e.g. "Dependency updates: 1 patch, 3 minor, 1 major; security issues: 0"). Done when: test asserts the intro contains no "npm run".
3. Feedback: confirm box and result message render directly under the chosen action (or scroll into view). Cancel/Escape closes the confirm and returns focus to the triggering button. Done when: test covers Cancel returning focus and Escape closing; message visible in the 1366x768 shot after a confirmed repair.
4. Update the help image/text, then `npm run typecheck` and `node --import ./test/ts-hooks.mjs --test test/maintenanceCentre.test.ts test/settingsSections.test.ts`; commit with `(Claude)`.

## Manager decisions
- Existing repair IDs, IPC and confirm gate (authorizeRepair) stay exactly as they are; layout and copy only.
- Hiding developer details behind a collapsed section does not remove the feature (kept reachable).
