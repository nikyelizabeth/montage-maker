## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 UX: Home top bar CP1
Done: CP1 (HomeTopBar: 28 px menu row + brand lockup, tabs Home/Library/Player/Browser, centred search, Customize, Assistant, Lock, avatar; Customize state shared via store/homeCustomize). Documents tab omitted (no Documents studio yet).
Next action: CP2 in HubView.tsx: Continue card with real preview + section strip + "Also open", Create cards (add Open project card styling), recent cards with real thumbnails (fixture covers are blank: generate covers from fixture media in the harness fixture), kind badges, hover Open/Duplicate/more, sort Recent/Name/Type + Favourites; then CP3 right sidebar, CP4 evidence (side-by-side PNG, Light/High contrast/sizes).
Failing: none (typecheck clean; qaUi, uiReachability, brandAssets, studioNav, uiLibrary, accessibility pass; ux-home-customize-shot PASS 5/5 on rebuilt app)
Files in progress (uncommitted): none of mine (pre-existing dirty planning files untouched)

# Task

Status: ready
Model: sonnet
Id: UX-home-fidelity-rebuild
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (HubView, Header/top bar, Home cards, sidebar), fixture media thumbnails
Must-not-touch: native/, export pipeline behaviour, encryption/unlock logic (UI only), project data format

## Goal
Manager FAIL at 19:58 PT (planning/reports/fidelity/SIGNOFF.md). Rebuild Home (board HomeV2.png + shell HomeV3.png) so it looks like the board. Follow planning/roadmap/FIDELITY-GATE.md exactly: every checklist item for these screens must be PASS, or MISSING only with "backing feature not built yet - task <id>". Start by taking a fresh screenshot, then work section by section, re-shooting after each. Keep every existing feature reachable (reachability test). Use shared components/tokens; replace old layout code where needed - do not keep the old layout. Up to 6 extra slices allowed (sort before 3445).

## Checkpoints
1. Fresh screenshot; top bar to the board (logo lockup, tabs, centred search, Customize, avatar; KEEP the File/Edit/... menu row as a slim 28 px row above the top bar styled per designs/concept/HomeMenuV1.png (owner 20:01 PT), all items reachable).
2. Continue card with real preview + section strip; Create cards; recent grid with REAL thumbnails from fixture media, badges, star, hover actions, sort.
3. Right sidebar (Jobs, Templates, What's new, Library) + watermark.
4. Side-by-side PNG to planning/reports/fidelity/home.png + checklist (all items) in planning/reports/UX-home-fidelity-rebuild.md; reachability, typecheck, full npm test + build. Status: done (manager signs off separately).

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.
