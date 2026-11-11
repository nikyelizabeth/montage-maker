## STATE (updated 2026-11-10T23:59 by claude-opus)
Last commit: (this commit) UIREVIEW-UX-login-keypad-auto-unlock-setting: FAIL (2 medium, 3 low)
Done: cp1 (shots read incl. new Security-tab shots, 32/32 harness), cp2 (report), cp3 (fix task 3495b1c1a queued)
Next action: none; manager SIGNOFF after 3495b1c1a.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-login-keypad-auto-unlock-setting
Release: next private build
Lane: A
Size: small
Depends: UX-login-keypad-auto-unlock-setting
Owns: planning/reports/UIREVIEW-UX-login-keypad-auto-unlock-setting.md, planning/reports/fidelity (review images only), planning/app/checks/ux-login-keypad.mjs (shots only), planning/app/shots/ux-login-keypad-*, planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review strictly and independently. Feature: login/Browser PIN keypad auto-unlock (owner decisions 2026-11-10 21:25 + 21:26) and its setting row "Unlock automatically when the PIN is complete" in Settings â€º Security â€º Lock (under a "PIN keypad" heading, shared `Switch` from ui/Toggle.tsx, shown only for PIN locks).
Targets: planning/designs/concept/Login.png (keypad look is already signed off; check nothing regressed) and docs/spec/ux-guidelines.md for the switch row (no board exists for it).
Evidence: planning/reports/UX-login-keypad-auto-unlock-setting.md; shots planning/app/shots/ux-login-keypad-auto-on-3digits-mirage-1366.png, ux-login-keypad-auto-off-full-mirage-1366.png and the other ux-login-keypad-* shots (28/28 check run). **Missing:** a shot of the Settings â€º Security â€º Lock tab with the new switch row (the builder's check does not open the Security dialog). Take it yourself (extend planning/app/checks/ux-login-keypad.mjs with one Security-dialog shot in Mirage, Light and High contrast at 1366x768; run `node planning/app/checks/ux-login-keypad.mjs` after `npm run build`).

UX check: switch row label clear and in the right tier (Secondary: Settings); tooltip truthful (âœ“ always present, legacy PINs after next unlock); no duplicate control; âœ“ key always visible in both modes; behaviour honest (ON unlocks at last digit, OFF waits for âœ“/Enter).

## Checkpoints
1. Read every shot listed above and the new Security-tab shots yourself; check standing owner rules (CURRENT-RULES: help text stays out of the way, all-themes gate).
2. Write planning/reports/UIREVIEW-UX-login-keypad-auto-unlock-setting.md: verdict PASS/FAIL + table element | target | app | difference | severity.
3. High/medium differences: ONE fix task `planning/queue/3495b1c1a-FIX-UX-login-keypad-auto-unlock-setting-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-login-keypad-auto-unlock-setting) with done-when per difference (re-shoot + Read both images). Review-loop cap (manager 2026-11-10 04:20): at most one fix round; no second UIREVIEW, further polish goes to queue-hold.
4. PASS: Status done; the manager writes SIGNOFF.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder)
- Setting stored in vault.options (`autoUnlockPin`, missing = on), readable while locked, changed only while unlocked (like "Lock when minimized").
- PIN length stored in vault.json (never the PIN); hidden while a decoy PIN of another length exists (âœ“ only).
- âœ“ stays visible in both modes. Legacy PINs keep âœ“-only until their next successful unlock.
