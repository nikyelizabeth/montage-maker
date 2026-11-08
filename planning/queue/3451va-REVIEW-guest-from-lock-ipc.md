# Task

Status: queued
Model: sonnet
Id: REVIEW-guest-from-lock-ipc
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-home-add-profile-signup-guest
Owns: docs/SECURITY.md (note only), src/main/index.ts (profiles:guestFromLock handler only), src/main/pickerRole.ts (startGuestSession only), test/accounts.test.ts
Must-not-touch: registry file format, crypto, hidden-profile handling, PIN/password verification, auto-lock, src/main/guest.ts

# Goal
Security review of the new `profiles:guestFromLock` IPC added by FIX-home-add-profile-signup-guest (Guest tile on the lock screen and Home). Use `senior-engineer` (sonnet), briefed with: the handler in src/main/index.ts (next to `profiles:switchFromLock`), `startGuestSession` in src/main/pickerRole.ts, `profiles:accountInfo` (guestEnabled), and test/accounts.test.ts.

Questions: (1) no arguments, nothing from the renderer reaches the launch path; (2) allowed while locked but reveals nothing (no profile data, no ids) and refuses while work runs (`runningWork() !== 'none'`) before anything is closed; (3) hidden profiles and guest processes are refused and get no tile (`guestEnabled` false); (4) the existing guest folder rules (createGuestFolder / sweepGuests) are reused unchanged and the guest session starts after `shutDown('logout')`, with the picker as fallback if it cannot start; (5) a failed launch never leaves the user without a window.

## Checkpoints
1. Review written to planning/reports/REVIEW-guest-from-lock-ipc.md with verdict, blockers, ranked recommendations.
2. Fix any blocker with a test in test/accounts.test.ts (small, focused); `npm run typecheck` + `node --import ./test/ts-hooks.mjs --test test/accounts.test.ts`; commit.
3. Record accepted findings / deferred risks in docs/HANDOFF.md "Unresolved issues".

## Manager decisions already made
- Guest from the lock screen uses the same launch path as the picker's Guest card (createGuestFolder + launchProfile with `guest: true`); no new process type, no new storage.
- When guests are off, the tile is absent and the IPC refuses; hidden profiles never get a Guest tile.
