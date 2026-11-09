## STATE (updated 2026-11-08T23:45 by claude-opus)
Last commit: (this commit) CP3 report; CP2 f63b253e; CP1 a033dd6e
Done: CP1 (shared page list, pill on every studio bar, centred menu removed, tour + help + DESIGN-DECISIONS, unit test, in-app shots 92/92); CP2 (14 studio-bar-only baseline rows refreshed, the other 154 rewritten rows have whole-screen drift not from this change and are restored to HEAD)
Done also: CP3 (report, UIREVIEW queue file 3451yi1x1, CODEX-LOG line)
Next action: none in this task; UIREVIEW 3451yi1x1 is queued. Manager item: qa:ui whole-screen baseline drift (report).
Failing: none (typecheck clean; npm test 2991 tests, 2990 pass, 0 fail, 1 skipped)
Files in progress (uncommitted): none of mine (pre-existing dirty paths from other sessions left untouched)

# Task

Status: done
Output: a033dd6e, f63b253e, report commit
Model: opus
Agents: claude-opus
Id: UX-one-page-selector-left
Release: 1.6.9
Lane: A
Size: medium
Depends: Browser review loop (3451yi1b1b) finished
Owns: src/renderer/src/components/Header.tsx (page/studio selector only), src/renderer/src/components/HomeTopBar.tsx (only if needed for shared page list), shared page list module if extracted, tests, planning/app/checks shot script, planning/design/DESIGN-DECISIONS.md
Must-not-touch: Browser panels/security, native/, project format, menu row contents

# Goal
Owner 2026-11-08 23:09: "for the page selected you made a new one that's in the middle but that doesn't really make sense because there already was one just to the left of it on some pages."
Seen (manager, planning/app/shots/fix-browser-unlocked-mirage-1366.png): on Browser/Library-type pages the studio bar shows a NEW centred "Browser â–¾" page menu, while the left side already carries the page/studio switch (studio pages: "â— Music studio â–¾" pill + Video/Music/Music Video tabs; Home: the Home/Library/Player/Browser/Split/Convert/Jobs tabs). Two selectors for the same job = duplicate control (UX philosophy, duplication rule).

Fix: ONE page selector, always in the same place on the LEFT of the studio bar:
- Studio pages: keep the existing left pill ("â— Music studio â–¾" etc.); its menu lists the studios AND every page (Home, Library, Player, Browser, Split, Convert, Jobs) from ONE shared page list (same list HomeTopBar TABS uses; one source, one command per destination via the command registry).
- Non-studio pages (Library, Browser, Split, Convert, Jobs, Player): the same left pill shows the current page ("â— Browser â–¾") with the same menu. Keep the Video/Music/Music Video tabs next to it only if they are there today on that page (they are a studio shortcut, allowed by the board).
- Remove the centred page menu entirely. The centre shows only the project/page title + save status.
- Home keeps its own tab row (Home board); no extra pill there.
- Keyboard: pill reachable by Tab, menu items by arrows; Ctrl K still lists every destination.

## Platform fit
- Reuses: existing studio pill Menu, HomeTopBar TABS list, command registry
- Registers: none new (destinations must already be registry commands; add only missing ones)
- Specialised: none
- Tests: unit test that every page appears exactly once in the shared list and the pill menu; shots (Read them yourself) of Browser, Library, Music, Video, Home at 1366x768 and 1440x900, mirage + light; refresh only the affected baselines with the reason
- New shared pattern?: no (removes a duplicate)
- Workflow: switching between pages/studios from anywhere
- Priority tier: Primary (always visible, one place)
- Map: page destinations rows
- Deviations from the board: owner decision; log in planning/design/DESIGN-DECISIONS.md (what, why, evidence)

Done-when: typecheck, npm test, build pass; shots read; no page shows two page selectors; report in planning/reports/. A UI review follows (queue `3451yi1x1-UIREVIEW-...` from planning/templates/UIREVIEW-TEMPLATE.md).
