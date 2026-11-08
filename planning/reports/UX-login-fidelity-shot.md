# UX-login-fidelity-shot
Agent: Claude
Result: partial (no follow-up file, per task)

## What
- Harness `planning/app/checks/ux-login-onboarding-shot.mjs` now also shoots lockscreen (Mirage), `lockscreen-light.png`, `lockscreen-hc.png`, and `login-after.png` (chooser) at 1440x900. Shots in planning/app/shots/fixtures/.
- Side-by-side: planning/reports/fidelity/login.png (board left, app right, unlock card under protected profile).
- Fixes: removed the explanation line "Your PIN or password is asked next." from HomePage (help text rule); the home page footer now sits at the bottom like the board (`.home-page.login-screen { grid-template-rows: auto 1fr }`).
- Already matching: logo + stacked wordmark, "Choose a profile", accent-border selected card, unlock card, gradient Unlock button, footer with version / encryption / theme, no menu row.

## Not done (need real features, not styling; Must-not-touch auth)
- Private Browsing button on the login screen: no preload/main API opens a Private window before unlock; needs main-side wiring and a security decision.
- Multi-profile chooser (board shows 4 tiles): the Login screen shows only the signed-in profile; profile list before unlock is a profiles-feature change.
- "Forgot PIN?" / "Use password instead" links: unlock card has "Switch user / home" and "Sign in a different way" (shown only with several methods).
- Tooltip "Your PIN (4 to 8 digits)…" can overlap the Unlock button while the input is focused/hovered.

## Tests
- `npm run typecheck`: clean.
- `npm test`: tests 2903, pass 2902, fail 0.
- `npm run build`: ok. Harness: all PASS (7 lines).
