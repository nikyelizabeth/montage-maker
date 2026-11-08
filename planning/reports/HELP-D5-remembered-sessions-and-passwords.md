# HELP-D5-remembered-sessions-and-passwords report
Agent: Antigravity
Result: done

## What was done
- Completed the documentation page `docs/help/browser/remembered-sessions-and-passwords.md` for D5 (remembered sign-ins and optional saved passwords) in compliance with `docs/help/STYLE.md`.
- Documented:
  - Distinction between staying signed in (cookies/site data) and saving passwords; neither setting automatically activates the other.
  - Prominent warning regarding shared computers, recommending locking the app when stepping away and deleting unneeded passwords.
  - Detailed steps for staying signed in, inspecting remembered sites ("Show websites that remember me"), and signing out per site.
  - Exact prompt and flow for password saving/updating, including options: Save / Update, Never for this site, and Not now. Restricted to secure (HTTPS) and localhost origins.
  - Explicit click-to-fill behavior: suggestion banner with "Fill <user name>", strictly tied to the exact origin, non-functional inside subframes or while loading.
  - Password management screen: authenticated Reveal (10-second display) and Copy password (clipboard cleared after 30 seconds), PIN/password requirement under an app lock, single-click Reveal/Copy with warning note when no app lock is configured.
  - Edit, Delete, and two-click confirmation for Delete all saved passwords.
  - App lock behavior: Browser lock closes views and drops pending prompts; whole app lock seals the password store so passwords cannot be saved, filled, revealed, or copied ("Unlock the app to use saved passwords.").
  - Security Activity log recording: revealing or copying records "Saved Browser password shown or copied" in Security > Activity when an app lock is present (unauthenticated setups have no security log).
  - Explicit limits and unsupported items: two-step logins not saved/filled, sign-in forms in frames unsupported, per-credential/site details not recorded in Security log.
  - Troubleshooting guidance covering missing save prompts, app lock requirements, DPAPI unavailability, unreadable/replaced lock stores, reset procedures, and session expirations.
  - Restored `## Interface levels` section noting identical controls across Quick, Standard, and Pro modes.
  - Evidence section marked "Screenshots: pending" (no competitor names, no actual secrets or keys).

## Source lines relied on
- `docs/CHECKLIST.md`: line 93 (D5 remembered sessions and optional saved passwords; sealed store: DPAPI + app-lock key; isolated-world capture and click-to-fill; management screen with authenticated reveal/copy; remembered sign-ins list; deferred items).
- `docs/spec/2026-11-01-phase-d-decisions.md`: lines 5–13 (D5 Browser sessions and passwords defaults, sealed store architecture, click-to-fill rules, management screen, malware limitations).
- `docs/HANDOFF.md`: lines 525–530 (D5 implementation details, `shared/passwords.ts`, `main/passwords.ts`, `browser-passwords.bin`, world 2051 execution, 10-second reveal, 30-second clipboard clear, lock-bound store behavior).
- `docs/SECURITY.md`: lines 22, 26, 182–183 (App lock DPAPI + vault key wrapping, same-account malware constraints).
- Code contracts & UI:
  - `src/renderer/src/components/BrowserView.tsx`: lines 208–335, 404–425, 540–585, 900–925.
  - `src/main/passwords.ts`: lines 44–45, 87.
  - `src/main/browser.ts`: lines 1690–1705.
  - `src/renderer/src/components/SecurityExtras.tsx`: line 228.
  - `src/shared/passwords.ts`: lines 1–65.

## Anything that could not be confirmed
- Live app-harness screenshot capture is pending per task specification ("Screenshots: pending").
- No other unconfirmed items; all labels and error texts verified directly against source implementations.

## Tests (actual)
- `npm run typecheck`: clean exit (code 0).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: 6/6 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/passwords.test.ts`: 8/8 pass, 0 fail.
- `npm run build`: successful production build.

## Commits (on branch lane-b)
- `74e70ac`: `1.6.7 HELP-D5: remembered sign-ins and saved passwords help page (Claude)`
- `f72d4ab`: `1.6.7 HELP-D5: remembered sign-ins help page, note that filled passwords can be read by the website's scripts (Claude)`
- `08f1e59`: `1.6.7 HELP-D5: correct security-log, delete-confirm and clear claims on remembered sign-ins page (Claude)`
- `8584a43`: `1.6.7 HELP-D5: quote the full unopened-store message on remembered sign-ins page (Claude)`
- `cfbc51a`: `1.6.7 HELP-D5: restore Interface levels section in remembered sign-ins help page (Antigravity)`
