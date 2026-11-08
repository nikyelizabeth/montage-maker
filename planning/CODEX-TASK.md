## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX-fidelity-home-b CP2 complete: harness check ux-home-customize-shot.mjs PASS 5/5, shots planning/app/shots/fixtures/home-customize.png and home-customize-focused.png)
Done: CP1 complete: code (favourites star, kind badge, Create icons, jobs strip, Continue cover, hover Open) and harness shot planning/app/shots/fixtures/home.png (ux-fixture-shots PASS after npm run build; hubFavourites 3/3). Hover Duplicate omitted: no real duplicate action for a closed project (would be fake). Editing-time counter omitted. Right sidebar not built (no real Templates/What's new source; Jobs strip exists). Fixture has no Continue card (no saved cover/last-open in fixture).
CP2 done in code: src/shared/homeLayout.ts, store/homeLayout.ts, Customize button + panel in HubView (presets Default/Recent first/Focused, move up/down, show/hide, per profile); test/homeLayout.test.ts 5/5, typecheck clean.
CP3 code done: groupOfCategory/groupResults in src/shared/commandSearch.ts, group headers in CommandSearch.tsx (PROJECT/MEDIA/TOOL/SETTING/COMMAND from registry categories; no projects/media indexed by design); commandSearch.test.ts 8/8, typecheck clean. CP3 DONE: harness ux-ctrlk-groups-shot.mjs PASS 3/3 (groups PROJECT/TOOL/SETTING/COMMAND), shot planning/app/shots/fixtures/ctrlk-groups.png (opened via topbar-search button; app shortcut is Ctrl+Shift+P/Ctrl+K button).
CP4 DONE (honest partial): ux-home-compact-shot.mjs PASS 3/3 (no overflow at 1366x768), shot planning/app/shots/fixtures/home-compact.png. Create shows 3 cards in one row (only Music/Video/Open exist; 3x2 would need Live/Image/Document studios = fake). No sidebar rail: right sidebar not built (no real data source), logged as difference for CP6 report.
CP5 DONE: ux-login-onboarding-shot.mjs PASS 5/5 (login.png, lockscreen.png, onboarding.png in planning/app/shots/fixtures/). CP6 DONE: full npm test found qaUi control-scan failure (HubView raw controls); fixed with shared Button/IconButton/Checkbox; qaUi/homeLayout/hubFavourites 14/14, typecheck clean, build OK, ux-home-customize-shot PASS 5/5; report planning/reports/UX-fidelity-home.md.
Next action: none for this task; follow-up planning/queue/3444bbb-UX-fidelity-login-onboarding.md (visual redo of Login/Onboarding)
Failing: none
Files in progress (uncommitted): none (runner-dirty planning/ files and Testing/ left untouched)

# Task

Status: done
Model: sonnet
Id: UX-fidelity-home-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-home
Owns: src/renderer (Home hub, Login, Onboarding, top bar, Ctrl K dropdown), src/shared/startup.ts, test/ (home tests)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Finish UX-fidelity-home (checkpoint 1 part done: greeting, live clock, Continue card, Create cards with studio accent top borders, recent grid with Recent/Name sort, Tools row; see src/renderer/src/components/HubView.tsx). Remaining toward planning/designs/concept/HomeV2.png and HomeCompact.png. Never fake data; unbuilt lanes are not shown; no feature removed.

## Checkpoints
1. Home v1 remainder: status strip "editing time this week" and "jobs running" only if a real source exists (jobs store: yes; editing time: add a UI-pref counter only if cheap, else omit and log); Continue card preview/colour strip from the real cover; Create cards icons (shared icon set); Live/Image/Document cards shown only when the studio exists; recent cards kind badge, favourites star (UI pref per profile), hover Open/Duplicate/more; right sidebar: Jobs (real queue, Pause/Cancel/Show log), Templates (only real ones), What's new, Library; faint logo watermark. Done when: harness screenshot of populated fixture + hubView tests pass.
2. Customize mode: presets, reorder, hide, saved per profile (UI prefs). Done when: unit test for pref parse/repair + harness shot.
3. Ctrl K grouped results dropdown (PROJECT/MEDIA/TOOL/SETTING/COMMAND groups) from real registries. Done when: test of grouping + shot.
4. HomeCompact 1366x768: sidebar rail, Create 3x2. Done when: shot at 1366x768.
5. Login.png and Onboarding.png (src/renderer/src/components/HomePage.tsx profile chooser, LockScreen, SetupWizard). Done when: shots.
6. Side-by-side report planning/reports/UX-fidelity-home.md with difference list; qa:ui reachability test, full npm test + build before the final commit.

## Manager decisions
- Home is src/renderer/src/components/HubView.tsx (not HomePage.tsx, which is the profile chooser).
- Data not available (jobs detail, templates, editing time) stays out until a real source exists.
