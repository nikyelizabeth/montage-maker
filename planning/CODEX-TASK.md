## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX-fidelity-home-b CP1 part: favourites star + kind badge)
Done: CP1 part (favourites star per profile, kind badge on recent cards)
Next action: CP1 remainder (Create card icons, Continue cover strip, Jobs sidebar from the real jobs store, hover Open/Duplicate), then CP2-6; no harness shot yet
Failing: none
Files in progress (uncommitted): none (runner-dirty planning/ files and Testing/ left untouched)

# Task

Status: ready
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
