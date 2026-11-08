# UX-shell-no-duplicates

Task: UX-shell-no-duplicates | Agent: claude (Haiku 5.5) | Result: done
Lane A, worktree montage-maker-dev (develop). Size small.

## What and why
Manager review (03:27 PT, planning/reports/fidelity/shell-pages-*.png): on tool pages the menu row also showed the
Video/Music/Combined pills and the project name + Saved, which the studio bar directly below already shows.

Cause (src/renderer/src/components/Header.tsx): the header row 1 rendered `studioSwitch()` and `nameBlock` whenever
no advanced/music studio bar was on. Every non-Home header also renders a studio bar (the tool/quick bar at
`data-testid="studio-bar"` with no `data-studio`), so both items were shown twice.

Change (Header.tsx only, no CSS change):
- Row 1 no longer renders the studio switch or the project name. It keeps logo, DEV badge, menus, the search
  (Ctrl K) and Lock.
- The project name (`nameBlock`, same gating as before) moved into the tool/quick studio bar, right after the page
  title menu, so it is not lost on tool pages. The advanced and music bars already had it and are unchanged.
- Advanced Video/Music/Combined menu rows were already logo + menus + Ctrl K + Lock; their code path is unchanged.
- Home (HomeTopBar.tsx) was not touched: its menu row never had studio pills or the project name.

Choice (Agent decision): the project name was moved, not removed, because it is the only place on tool pages that
shows it and it has rename (F2) access. Placement after the page title is my choice; a manager could move it.

## Checkpoints
1. Done: menu row = logo, DEV, menus, Ctrl K, Lock on every non-Home page (see shots below).
2. Done: shots re-taken, typecheck, full npm test, build. Planning files committed with `git add -f`. No follow-up file.

## Commands and output
- `npm run typecheck` : no errors (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/headerLayout.test.ts` : tests 8, pass 8, fail 0.
- `npm run build` : built (electron-vite build; renderer and main ok, "built in" lines printed, exit ok).
- `npm test` : tests 2873, pass 2872, fail 0, cancelled 0, skipped 1. The skipped test is
  "tokenizer: known CLIP ids with the real vocabulary" (`# SKIP`, needs MM_CLIP_DIR, environmental and pre-existing).

## In-app checks (harness, planning/hw.ps1 check)
- `planning/app/checks/ux-old-shell-pages-shots.mjs`: all 6 pages found, `studio-bar` present, `row2` absent on each.
  Shots: planning/reports/fidelity/shell-pages-{video-quick,library,convert,split,jobs,browser}.png
  Verified by eye: library shot shows menu row = logo, DEV, menus, Ctrl K, Lock; studio bar = Video/Music/Combined,
  "Library" page menu, "shell-pages Saved" name.
  The first run used a stale build (it still showed the pills in row 1); after `npm run build` the second run was correct.
- `planning/app/checks/ux-unified-shell-shots.mjs`: planning/app/shots/unified-shell-video-advanced.png (menu row
  logo, DEV, compact menu, Ctrl K, Lock; Edit/Export and Quick/Advanced in the studio bar). Unchanged path.
  Also refreshed unified-shell-home.png and unified-shell-video-quick.png.

## Not done / follow-ups
- Music and Combined shots (video-advanced/music/combined from the checkpoint text) were not re-shot separately:
  the change does not touch those code paths (studioBarOn/musicBarOn branches unchanged). Advanced video was shot.
- No follow-up queue file (no partial). Manager stop: none in CODEX-TASK.md.

## Deviations
- CODEX-TASK.md had no `## STATE` block, so STATE was not used; the task file was left `Status: done` in the working tree.
- Other dirty planning files (CURRENT-RULES.md, designs/concept, queue deletions, many shot PNGs) were already modified
  before this task and were not committed.
