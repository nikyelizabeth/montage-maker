# UX-fidelity-home (+ UX-fidelity-home-b)

Agent: claude
Result: done (honest partial on fidelity: see Differences)

## Journey status
Home, Customize, Ctrl K groups, 1366x768 Home, profile chooser, lock screen and first-run onboarding all render and are reachable; no journey stage regressed (qa:ui control scan and reachability tests pass).

## What changed
- CP1 HubView: greeting, live clock, Continue card, Create cards with studio accents and icons, recent grid with Recent/Name sort, favourites star, kind badge, hover Open, jobs strip, Tools row.
- CP2 Customize mode: `src/shared/homeLayout.ts`, `store/homeLayout.ts` (presets Default/Recent first/Focused, reorder, hide, per profile UI pref).
- CP3 Ctrl K results grouped PROJECT/MEDIA/TOOL/SETTING/COMMAND from registry categories (`src/shared/commandSearch.ts`, `CommandSearch.tsx`).
- CP4 HomeCompact 1366x768 checked: no overflow.
- CP5 Login / lock / onboarding shots (no UI change needed): `planning/app/checks/ux-login-onboarding-shot.mjs`.
- CP6 fix found by full `npm test`: `test/ui/qaUi.test.ts` failed (HubView 14 raw controls, allowed 3). HubView now uses shared `Button`, `IconButton`, `Checkbox`; the Create card carries a `qa-ui-allow` marker (layout surface). The allowlist file was NOT raised.

## Checks (real output)
- `npm run typecheck`: clean (after the fix).
- Full suite before the fix: tests 2822, pass 2820, fail 1 (the qaUi control scan above), skipped 1. After the fix: qaUi + homeLayout + hubFavourites 14/14 pass. The full suite was not re-run after this one-file fix.
- `npm run build`: OK.
- Harness (hw.ps1 check): ux-home-customize-shot PASS 5/5 after the fix. Earlier PASS: ux-ctrlk-groups-shot 3/3, ux-home-compact-shot 3/3, ux-login-onboarding-shot (onboarding visible, chooser visible, lock screen "Enter your PIN" visible; 5 PASS).
- Shots in planning/app/shots/fixtures/: home.png, home-customize.png, home-customize-focused.png, ctrlk-groups.png, home-compact.png, login.png, lockscreen.png, onboarding.png.
- Not run: `npm run qa:ui` as a whole.

## Differences from the concept designs (not faked)
- Home: no right sidebar (Jobs detail, Templates, What's new, Library: no real data source); no editing-time counter; no hover Duplicate for closed projects; Create shows 3 cards in one row (Live/Image/Document studios do not exist, so no 3x2 grid); no HomeCompact sidebar rail.
- Ctrl K: projects and media are not indexed (groups present only when real entries exist).
- Login (updated by UX-fidelity-login-onboarding-b): the chooser now has the wordmark hero, accent border on the selected tile and a Protected/Open label. The unlock stays a separate screen (merging would touch unlock logic) but now uses the same wordmark hero, a card, and shared Buttons for Unlock. Still different: no inline unlock card on the chooser, no multiple styled avatars, no "Private Browsing window" button, no "Forgot PIN?" (the existing "Sign in a different way" link covers backup methods). Onboarding keeps the existing multi-step "Set up Montage Mirage" dialog; only footer buttons moved to the shared Button and the active step got an accent underline. The concept's layout is not reproduced. The lockscreen/onboarding screenshots were not re-taken in this session (qa:ui held the hardware lock).

## Follow-ups
- Login/Onboarding visual redo to match Login.png and Onboarding.png (needs the real profile avatars and a combined unlock card; touches HomePage.tsx, LockScreen.tsx, SetupWizard.tsx): suggest queue file after 3444bb.
