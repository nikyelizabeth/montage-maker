# UX-login-onboarding-fidelity-rebuild
Agent: Claude
Result: partial (follow-up: planning/queue/3444bbbbc-UX-fidelity-onboarding-6-steps.md)

## What
- CP1 done (commit cf9c6545): Login/lock + profile chooser rebuilt per Login.png. New shared `LoginParts.tsx` (watermark, footer with version/encryption/theme). LockScreen and HomePage use the same `login-*` layout: stacked lockup, "Choose a profile", profile card, "Unlock <name>" card with a PIN/password field and gradient Unlock button, footer. The PIN keypad was replaced by a field (digits only, 4-8); unlock logic (`window.api.security.unlock`) is untouched. Version comes from a build-time `__MM_VERSION__` define in electron.vite.config.ts.
- CP2 part 1 (this session, second commit): SetupWizard is now a full-screen flow (`.onb-screen`), not a Dialog over Home: logo hero on step 1, Skip always visible in the header, step links as dots row, footer actions. Inner steps are still the old seven.

## Fidelity checklist - Login
- Logo + stacked wordmark, "Choose a profile": PASS
- Profile card (avatar, name, Protected label, accent border): PASS
- "+ Add profile": PASS (shown when the app allows adding; chooser view)
- Other profile cards (Studio, Guest): MISSING - backing feature not built yet (the app has one profile per data folder; no profile-list feature)
- Unlock card (title, field, Unlock, alternate method): PASS ("Sign in a different way" stands in for "Use password instead"); "Forgot PIN?": MISSING - no reset flow exists
- "Open a Private Browsing window": MISSING - the Browser is locked while the app is locked by design; showing it needs an owner security decision (not faked)
- Footer, watermark: PASS
## Fidelity checklist - Onboarding
- Full-screen flow: PASS. Skip always visible: PASS. 6 steps with dots, studio picker, look previews, profile/privacy, quick setup, Hub landing: NOT DONE this session (follow-up file above).

## Tests / evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx`: 7 pass, 0 fail (PIN test updated for the field).
- `npm run build`: ok. Harness `planning/app/checks/ux-login-onboarding-shot.mjs`: all PASS; shots in planning/app/shots/fixtures/{login,lockscreen,onboarding}.png.
- NOT run: full `npm test`, side-by-side PNGs, Light/High-contrast and size shots (planned in the follow-up's final checkpoint).

## Deviations
- Stray empty-ish file planning/CODEX-TASK.md.new was created by mistake and could not be deleted (rm refused); please remove.
