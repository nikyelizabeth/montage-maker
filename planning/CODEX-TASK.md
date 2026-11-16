## STATE (updated 2026-11-15 by Claude)
Last commit: see git log (shared Checkbox/Button/Slider to satisfy the raw-controls allowlist; full npm test 5444 pass, 0 fail; lint:boundaries ok).
TASK CLOSED as partial: remainder (harness shots, qa:ui all themes, Library source) is in queue/UX-accent-matched-branding-and-avatar-b-library-and-qa.md.
Done: cp4 (Add-a-profile form has optional "Profile picture (optional)" fieldset via shared PictureChoice, passes avatar to profiles.create which already stores it via registry; skip = initials; self-signup path unchanged; no unit test added), cp3c (crop UI, project frames; Library source NOT built: no library listing reachable from the dialog, hidden as an empty source), cp3b (avatar on lock screen, home tile, account menu), cp3a (Profile Manager "Picture…" mode: colour swatches + PC file, crop/downscale to 24KB/128 via src/shared/avatarFit.ts + src/renderer/src/avatarEncode.ts, preload profiles.setAvatar, test/avatarFit 3/3, typecheck clean); cp1 derive helper (src/shared/brandDerive.ts); cp2 code wiring (matchBrandToAccent pref, AppearanceSettings checkbox + "Brand colours" + fallback line, applyAppearance sets --brand-tint-a/b + data-brand=match, BrandMark stops use --brand-a/b, styles.css scoped rules with login/locked-browser reset). Checkpoints per planning/mockups/accent-branding/proposed-BUILD-accent-matched-branding-avatar.md (cp1-5) plus SIGNOFF build notes a-d.
Next action: cp5 done (help text in docs/help/settings/appearance.md; help.test + offlineHelp.test pass). Remaining: Library avatar source (needs a library listing API), UI-FEATURE-INVENTORY regeneration (npm run ui:inventory), harness shots + qa:ui all themes (cp2 leftover), full npm test before last commit.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Id: UX-accent-matched-branding-and-avatar
Release: 1.6.10
Lane: A (manager 2026-11-14)
Size: medium
Depends: DESIGN-accent-matched-branding-and-avatar-mockup (done; mockups + spec in planning/mockups/accent-branding/)
Owns: src/renderer (appearance settings, brand/logo + AI button components, avatar), src/shared (prefs schema additions), test/ui
Must-not-touch: login/sign-in screen branding, exported media, installer/app icons, profile encryption code paths beyond calling the existing protected storage API
Tests: npm run typecheck, npm test, qa:ui across ALL themes (accent-tinted logo + contrast), migration test: existing profiles without the new prefs keep default brand and initials avatar
# Goal
Build the approved 3491 design: accent-matched logo/wordmark/AI-button gradient (option in Appearance, live update, brand-colours reset, not on login) and profile picture (colour, library, PC file, project frame; crop; stored in protected profile storage). Owner request 2026-11-09 23:10.

## Owner addition 2026-11-09 23:12
Profile creation/setup flow gets an optional "Add a profile picture" step (same choices: colour/initials, library, PC file, project frame Ã¢â‚¬â€ for a brand-new profile with no library/projects yet, show colour + PC file and hide empty sources). Skippable ("Skip for now" keeps the initials avatar), changeable later in profile settings. Include it in the mockups and tests (new-profile flow with and without a picture; protected/encrypted profile stores it under the same protection).




## Manager 2026-11-11 15:35
SIGNOFF.md verdict PASS-with-notes (apply its notes). Remaining Depends: "1.6.9 cut".





## Moved from lane B (2026-11-15T14:31:28)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


## Manager 2026-11-15 14:38
Stale STATE block (from an unrelated HW-SCARLETT session) removed; 1.6.9 is long released, so that Depends is gone. Start at checkpoint 1.


## Runner automatic check FAILED (2026-11-15T15:14:45)
After commit(s) 94446dd..9ccfed5: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261115-151439.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

