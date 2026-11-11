## STATE (updated 2026-11-10T18:10 by claude-opus)
Last commit: 681d74e0 (before this task)
Done: 1 (mockup + PNGs, `npm run mockup:shoot`)
Next action: checkpoints 2-5 — LockScreen stages (tiles first on in-session lock), iPhone keypad CSS, pill buttons; picker "Sign in with username and password" button.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: UX-login-keypad-iphone-style
Release: next private build (owner request 2026-11-10 17:21)
Requested: 2026-11-10 17:23
Lane: A
Overlap-ok: yes
Size: medium
Depends: FIX-double-login-repro-in-app (3495a; same screens â€” run right after it)
Owns: LockScreen*.tsx / login + profile chooser components, PIN keypad component, their CSS, planning/mockups/login-keypad/ (new), tests, test/ui/baselines (login/lock only), planning/design/DESIGN-DECISIONS.md, planning/reports
Must-not-touch: unlock/PIN/password verification logic, key derivation, encryption, profile storage, hidden-profile entry semantics (UI entry point only)

# Goal (owner's words)
"When Montage opens, the keypad should be hidden until you click on a profile. There should be a button to sign in with username and password if it is a hidden profile. The keypad still doesn't look like what I want: the buttons should be circles, there should be no background behind it, kind of like an iPhone, the buttons should be semi-opaque, and the dots should still show. 'Sign in a different way' and 'Switch user / Home' should be buttons."

## Checkpoints
1. **Mockup first:** planning/mockups/login-keypad/login-keypad.html (+ PNG screenshots, light + mirage, 1366x768 and 1920x1080): (a) launch state â€” profile tiles only, no keypad; (b) after clicking a profile â€” keypad shown; (c) "Sign in with username and password" flow. Follows the app's mirage background/branding.
2. **Launch state:** only the visible profile tiles (+ Guest) and a **"Sign in with username and password"** button (for hidden profiles: opens a username + password form; never lists or hints at hidden profiles; same verification path as today's hidden-profile entry). No keypad until a profile is clicked.
3. **Keypad (iPhone-style):** appears after a profile is clicked (with that profile's avatar + name above). Round digit buttons (equal circles, 3Ã—4 grid with 0 centred), **no panel/card background behind the keypad** (sits directly on the login background), buttons **semi-opaque** (frosted, e.g. white/black at ~15â€“25% with subtle border, readable in light + mirage), press state brightens; letters under digits optional. **PIN dots** row above the keypad stays visible and fills as digits are typed; wrong PIN shakes the dots. Keyboard typing works too; Backspace/Delete removes a digit.
4. **Buttons, not links:** "Sign in a different way" and "Switch user / Home" become real buttons (pill buttons, semi-opaque to match), keyboard focusable, placed under the keypad.
5. Accessibility: each key has an aria-label; focus ring visible; reduced-motion respected.
6. Tests: keypad hidden on launch and shown after profile click; hidden profiles never listed; username/password route uses the existing verification; PIN dots count; buttons are <button>. typecheck, full npm test; qa:ui baselines for login/lock only; before/after shots + the mockup in planning/reports/UX-login-keypad-iphone-style.md.
