# FIX-MC-switch-review

Agent: Claude
Result: partial (M1 done, M2 reviewed omit, M3 Mirage only)

## What
- M1: `MulticamBar` now shows each angle's state. Offline (file not found) -> "· OFFLINE"; absent (no library item) -> "· MISSING"; dashed, error-styled, tooltip gives the reason; empty group shows "No angles in this group yet". `multicamNav.ts`: new pure `projectAngleState` / `angleGapReason`; `cutToAngleNumber` and `stepAngle` refuse a cut to a gap with that reason (button, keys 1-9, Ctrl K next/prev all share them).
- M2: reviewed omit, recorded in `planning/design/DESIGN-DECISIONS.md`: proxy use is a per-file preview engine detail with no per-angle state, so a label would be a guess.
- M3: re-shot Mirage 1366x768 only (bar, angle 2, audio mode). Light / High contrast NOT shot: the harness has no theme switch. Not cleared.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/multicamGap.test.ts`: 2 pass, 0 fail.
- qaUi + shortcutSnapshot + automation* + uiSecurity*: 113 pass, 0 fail.
- `npm run build` ok; `mc-switch-ui.mjs` 1366x768: all PASS, "mc-switch-ui ok" (now 3 angles, third has no source; new check passes: state `absent`, text "Spare · missing", error + gap classes).
- Shot Read: `planning/app/shots/mc-switch-bar-1366x768.png` shows Spare dashed with "MISSING", distinct from Wide/Close.
- Full `npm test` not run.

## Not done
- M3 Light/HC shots; first-use tip dismissal before the audio shot (the shot is unchanged from before).
- Help page `docs/help/video/multicam-editing.md` is lane B's file and is absent here; gap behaviour not documented there.
- Follow-up UIREVIEW not queued (manager places).
