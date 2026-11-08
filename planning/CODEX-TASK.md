## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-login-profile-chooser)
Done: CP1-CP4 (tiles, keyboard, unlock card, tests, shots, fidelity/login.png)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-login-profile-chooser
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: Login / lock screen UI (LoginParts.tsx, LockScreen, profile chooser) + CSS + tests; read-only use of the profile registry's VISIBLE list via an existing or one new validated IPC call
Must-not-touch: registry file format, crypto, hidden-profile handling, PIN/password verification, auto-lock

## Why
Owner 2026-11-08 07:39 PT: yes â€” show several profiles to choose from before unlocking, as in planning/designs/concept/Login.png (4 tiles: avatar, name, Protected / Shared / No saved data).

## Security rules (non-negotiable)
- Only VISIBLE profiles from profiles.bin (stored in the clear by design, docs/spec/2026-11-02-profiles-registry-crypto-design.md). HIDDEN profiles are never listed, counted, hinted or timed differently; unlocking a hidden profile stays the existing "type username + password" path.
- The chooser shows display name, avatar and the protected flag only â€” no locations, paths, recent projects or anything from inside a profile.
- Selecting a protected profile opens the existing unlock card for that profile; nothing loads before successful unlock.
- If an IPC call is added: read-only, no arguments, returns only {id, displayName, avatar, protected} for visible entries; add it to the IPC allowlist test.

## Checkpoints
1. Chooser row of profile tiles (Login.png size/spacing), selected tile with accent border; keyboard: arrows move, Enter selects, Esc back. "+ Add profile" opens the existing create-profile flow (only if allowed while locked today; otherwise MISSING + reason).
2. Unlock card under the selected protected profile (existing verification); unprotected profiles open directly as today.
3. Tests: hidden profiles never appear (unit test with a registry containing hidden entries), IPC returns only the 4 fields, keyboard navigation.
4. Shots with a fixture of 3-4 visible profiles + 1 hidden (Mirage/Light/HC), recompose planning/reports/fidelity/login.png (app left, Login.png right), typecheck, full npm test, build, git add -f planning files. No follow-up file.

## Manager 07:43 PT
3444g refreshed baselines before this task; after the chooser lands, refresh ONLY the login/lock baselines (npm run qa:ui baselines for login) and commit them. Compose side-by-sides with `npm run fidelity:compose -- <board> <shot> <out>` (ffmpeg/powershell are not allowed).
