## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (FIX-home-add-profile-signup-guest)
Done: checkpoints 1-4 (bug 1, bug 2, bug 3, section 4 picker restyle, in-app checks, shots, follow-up 3451va queued)
Next action: none; task done (follow-up 3451va-REVIEW-guest-from-lock-ipc runs next)
Failing: none in this task (assistant.test.ts/assistantChats.test.ts flaky under full-suite load, pass alone)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: FIX-home-add-profile-signup-guest
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: src/shared/accounts.ts, src/renderer/src/components/HomePage.tsx, LoginTiles.tsx, LockScreen.tsx, AddAccountDialog.tsx, App.tsx (addMode wiring only), src/main/index.ts (profiles:* handlers for accounts/guest only), src/preload/index.ts (matching entries), tests
Must-not-touch: registry file format, crypto, hidden-profile handling, PIN/password verification, auto-lock, guest folder sweeping rules in src/main/guest.ts (reuse, don't change)

# Goal
Owner 2026-11-08 14:48 PT reported three account bugs on the Home/login page:

1. "+ Add profile shows up when only an administrator should be able to add profiles." HomePage.tsx shows the button for every addMode except 'none' â€” including 'refused' (a non-admin profile with "Only administrators can add accounts"). Fix: show "+ Add profile" ONLY when addMode is 'manager' (administrator), 'signup' (self-signup allowed) or 'setup' (single-user legacy mode, which is the owner). Hidden for 'refused' and 'none'. Same rule wherever the button appears (Home, lock-screen chooser).

2. "When I allowed other users to make profiles from the home screen it still asked for the admin password." With "Anyone can create an account from the picker" ON (AccountSettings.selfSignup), adding an ordinary account from Home must NOT ask for an administrator password â€” it goes through `profiles:selfSignup` (creates an ordinary, non-admin account). Find why it still asked:
   - addAccountMode returns 'manager' for an administrator before checking selfSignup, and the manager path confirms with the admin password; and/or
   - addMode is computed once at start and not refreshed after the setting changes (App.tsx ~299/687); and/or
   - the setting is not persisted/read back.
   Fix: when selfSignup is on, Home's "+ Add profile" opens the signup form (name â†’ Create account, no password) for everyone, with a secondary "Add as administratorâ€¦" link for administrators that keeps the password-confirmed Profile Manager path (admin rights still need the password). Refresh addMode whenever account settings change. Add tests for addAccountMode (all role/admin/selfSignup/guest combinations) and for the refresh.

3. "When I enabled guest they didn't show up." AccountSettings.guest is only honoured by the old picker window (pickerPage.ts guest card). The lock-screen chooser (LoginTiles) and the Home page never show a Guest tile. Fix: when guest is enabled, show a "Guest" tile (grey G avatar, sub-label "Nothing is kept") after the profile tiles on the lock-screen chooser and on Home. Choosing it ends the current session the ordinary way and starts a guest session through the EXISTING guest launch path (pickerRole guest route / createGuestFolder) â€” modelled on profiles:switchFromLock: a new no-argument IPC (e.g. `profiles:guestFromLock`), allowed while locked, refused while work is running (same message style), nothing unlocked or revealed, picker/guest folders handled by the existing code. Add it to the IPC allowlist/locked-allowed list deliberately and add tests (refused while work runs; hidden profile / guest process gets no Guest tile; guest tile absent when the setting is off).

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Bug 1 + tests. Bug 2 root cause written in the report with file:line, fix + tests.
2. Bug 3 + tests; in-app check (extend planning/app/checks/ux-login-profile-chooser.mjs): guest on â†’ Guest tile visible on lock screen and Home; guest off â†’ absent; non-admin with signup off â†’ no "+ Add profile"; signup on â†’ Create account form without a password prompt.
3. `npm run typecheck`, `npm test`, `npm run build`; shots mirage at 1440x900; commit; report planning/reports/FIX-home-add-profile-signup-guest.md.
4. Queue `3451va-REVIEW-guest-from-lock-ipc` (senior-engineer security review of the new IPC: no args, refuses while work runs, no profile data revealed, hidden profiles untouched) so it runs right after this task.

## 4. Old-style picker window at app start (owner 14:49 PT)
"When I closed and opened the app it opened the OLD UI login with the guest profile active; when I clicked the admin profile it reopened the new UI."
With several profiles, the app starts in the picker role, which draws `pickerHtml` (src/main/pickerPage.ts: "Who is using Montage Mirage?", old 130 px cards) â€” never restyled to Login.png. Restyle it to the same look as the new lock-screen chooser: logo + stacked MONTAGE/MIRAGE wordmark, "Choose a profile", the same tile cards (gradient initials avatar, name, sub-label), Guest tile (if enabled) and "+ Add profile" (only by the bug-1 rule), the login footer (version Â· "Profiles are encrypted on this device" Â· theme), centred vertically and horizontally at any window height, theme colours from the same tokens (copy the computed values into the page CSS; the page has no scripts).
KEEP its security design exactly: data: page, strict CSP (no scripts, `default-src 'none'`), links handled by `parsePickerUrl`, no preload. Only HTML/CSS strings change; add tests on the generated HTML (CSP unchanged, no <script>, guest card only when enabled, focus/autofocus on the LAST-USED profile â€” never on Guest, so Guest never looks active by default).
Also check why the owner saw Guest "active": if a guest session was left open/selected, or autofocus/hover styling made Guest look selected, fix it so the last-used real profile is the default.
Shots: picker window mirage/light at 1440x900 and 1440x2000 next to Login.png (`npm run fidelity:compose`), `git add -f`.
