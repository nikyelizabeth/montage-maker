## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-login-fidelity-shot)
Done: CP1 shots, CP2 compose + fixes, CP3 checks
Next action: none; task done (report planning/reports/UX-login-fidelity-shot.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-login-fidelity-shot
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: Login / profile chooser / lock screen UI (LoginParts.tsx, LockScreen, HomePage profile chooser) + CSS; login harness
Must-not-touch: authentication, encryption, PIN/password logic

## Why
Manager 05:35 PT: Login was rebuilt (3444b7, cf9c6545) but no side-by-side exists. Board: planning/designs/concept/Login.png.

## Checkpoints
1. Harness shots at 1440x900: profile chooser (2-3 profiles, one Protected), unlock card under a selected protected profile, Private Browsing button, footer; Mirage + Light + High contrast.
2. Compose planning/reports/fidelity/login.png (app left, Login.png right); fix visible mismatches (logo + stacked wordmark, "Choose a profile", card size + accent border, unlock card, Private Browsing, footer with version/encryption/theme). No menu row on the login screen (owner rule).
3. Help text out of the way (CURRENT-RULES). Gate checklist (Login), typecheck, full npm test, build, git add -f planning files. No follow-up file.
