## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp2 part 1 of UX-app-wide-design-standard-c)
Done: cp1 part 1 (Library card status badges); cp2 part 1 (player timecode on Mirage counter tokens); cp2 part 2a (player transport row now on shared Toolbar in MediaPlayer.tsx; typecheck + 35 player tests pass)
Next action: cp2 part 2b DONE (queue rows use shared ListRow, drag/Alt+Arrows/Delete kept; 30 player tests pass). Next: screenshots for cp1/cp2 via hw.ps1, then cp3 Browser, cp4 Convert/Jobs, cp5 final checks + report.
Failing: none
Files in progress (uncommitted): none (planning/ files dirty before this session were not touched)

# Task

Status: ready
Model: sonnet
Id: UX-app-wide-design-standard-c
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-app-wide-design-standard-b3
Owns: src/renderer (Documents, Inspector, panels/docking/detached windows, onboarding, help viewer), scripts + package.json (design-standard check), docs/help, planning/app/checks, docs/spec
Must-not-touch: native/, export pipeline behaviour, playback/decoding logic

## Goal
Slice C of the app-wide design standard (planning/reports/UX-app-wide-design-standard.md; DECISION-2026-11-07-visual-design-standard.md; DIRECTIVE-2026-11-07-ui-ux-excellence.md). Recreated by the manager 2026-11-07 09:00 PT: the original 3464c/3435h1c file was lost in a promote race. Media surfaces onto the shared tokens/components/registries, visuals only, behaviour unchanged.

## Checkpoints
1. Library / Media pool: thumbnail badges (audio present, proxy/offline/cloud status), grid/list toggle, clear filenames, hover-scrub hook point (SE-1 lands in 1.6.10), shared EmptyState. Done when: harness screenshots Mirage + Light; existing library tests unchanged.
2. Media Player: Mirage counter display for timecode, transport on the shared Toolbar, meters, playlist on shared list rows. Done when: screenshots + player tests unchanged.
3. Browser: tabs, toolbar and Private Browsing chrome on shared Tabs/Toolbar (same safety behaviour; say "Private Browsing"). Done when: screenshots + browser/privacy tests unchanged.
4. Convert and Jobs: shared components, ProgressBar, ErrorNotice; jobs detail (Pause/Cancel/Show log) per HomeV2. Done when: screenshots + tests unchanged.
5. Reachability test (3435f3) passes; typecheck, targeted tests, then full npm test + build before the final commit. Report planning/reports/UX-app-wide-design-standard-c.md, Status: done.
