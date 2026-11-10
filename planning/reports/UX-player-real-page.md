# UX-player-real-page (OP-2, audit F12) — report

Agent: claude-opus
Result: done

## Journey status
Play media without a project: works end to end in the built app (page selector / Home Player tab → Player page → From Library → playing → ✕ back to the empty page). No passing journey stage regressed (navigation, Library, Jobs, Home checked in the harness run below).

## What and why
Owner decision OP-2 (2026-11-09): the Player is a real page; the small floating player is only for "Play next" / "Add to queue" from other pages and never follows the user.

- **Navigation store** (`src/renderer/src/navigation/navState.ts`, `components/viewTypes.ts`, README): `'player'` is now a page (`VIEWS`). Opening it keeps the studio; Back returns to the previous page.
- **Page list** (`src/shared/pageDestinations.ts`): `currentPage(view)` (the old `playerOpen` overlay flag is gone). `player.open` gets `shortLabel: 'Player'` (`src/shared/commands.ts`), so the pill and Home tab say "● Player ▾" / "Player"; menus and Ctrl K keep "Media Player". `commandOrganisation.ts` surface label and `test/fixtures/ui-feature-inventory.json` (via `npm run ui:inventory`) updated to match.
- **Player page** (new `src/renderer/src/components/PlayerPage.tsx`): with a queue it is the full player (the existing PlayerV3 layout, now in the app grid's content row so the status strip stays visible); with nothing queued it has its own empty state: **Open file…**, **From Library…**, **Recent**. Shared `Button`; tokens only.
- **Floating player** (`components/PlayerDock.tsx`, pure rules in new `src/shared/playerFloat.ts`): drawn only on the page where a queue action started it (`floatShown`), never on the Player page, hidden on any other page (the queue is kept for the Player page); opening the Player page adopts the queue so it does not float again. The old floating launcher dialog is removed (the page replaces it). PlayerDock stays mounted for the lock / protected-folder cleanup and the detached window's action bridge (unchanged).
- **Player store** (`store/player.ts`): `openPlayer` (every "Play": Library/Project Media double-click, job outputs, Open file…, recents) asks for the Player page (`pageAsk`; App answers with `openPage('player')`); `enqueuePlayer` marks the float with the shown page (`notePlayerView`). New `pickAndPlay()` holds the file-picker IPC (UI-layer rule), used by the page and `player.openFile`.
- **Header**: the player's own studio bar (title + Compare A/B) only on the Player page while playing; on other pages the floating player never changes the bar.
- **CSS**: `.player-page` (grid row 2) replaces the fixed `--player-top: 72px` overlay; `.player-float` stacks the queue under the picture; launcher rules removed.
- `headerLayout.HeaderWorkspace` and the Tutorial view mapping accept `'player'` (no tour for it; maps to the montage tutorial like Home).

Decision (Codex decision, safest): every "Play" opens the Player page; only "Play next" / "Add to player queue" float. When the float hides on another page, playback stops but the queue is kept (nothing lost); it reappears on its own page or on the Player page.

## Commits
See CODEX-LOG line (sha recorded there and in CODEX-TASK.md STATE).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/navigationStore.test.ts test/pageDestinations.test.ts test/playerFloat.test.ts`: tests 23, pass 23, fail 0.
- `... test/headerLayout.test.ts test/homePlayerTile.test.ts test/playerActions.test.ts test/player.test.ts test/help.test.ts`: tests 47, pass 47, fail 0.
- `npm run lint:boundaries`: first run FAIL (new layer violation PlayerPage.tsx window.api) → fixed with `pickAndPlay()` in the store; `--update-ui-allowlist`: "UI layers: 420 allowlisted-or-new hits in 87 file/rule entries; ratchet ok" (allowlist shrank only).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".
- `npm run docs:map`: "Generated docs/MAP.md (1463 inventoried files)".
- `npm run build`: ok.
- Full suite (CSS changed, manager rule 00:50): `node --import ./test/ts-hooks.mjs --test --test-timeout=60000 --test-concurrency=8 --test-reporter=dot test/*.test.ts test/*.test.tsx test/ui/*.test.ts`: **1 failure, pre-existing and not from this task**:
  `✖ video commands are hidden in Music Studio and offered in Video and Combined — AssertionError: no DAW command is registered before it works (test/studioNav.test.ts:125)`. Its allow-list of `music.*` commands predates the F15 registry commands added in 8c946e4b / fb8e34ff / e1a3a51b; this task's only `commands.ts` change is `shortLabel: 'Player'` on `player.open` (`git diff HEAD -- src/shared/commands.ts`). Queued fix: `planning/queue/3511b-FIX-studioNav-music-command-allowlist.md`.

New tests: `test/playerFloat.test.ts` (float on its page only, never follows, adopted by the Player page); `test/navigationStore.test.ts` OP-2 tests (Player is a page from every page/studio, studio kept, Back; App/store/dock wiring); `pageDestinations` / `headerLayout` updated.

## In-app checks
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs` (built app, isolated profile under %TEMP%): **ALL PASS**, 16/16, both 1366x768 and 1440x900:
selector opens the Player page (empty, pill "● Player ▾", Open file… + From Library…), playing on the Player page (bar = player), Library: player does not follow + "Add to player queue" floats there, Jobs: no float, Home: no float, Home Player tab opens the Player page with the queue, ✕ returns to the empty page. No horizontal overflow at either size.

Shots (Read): `planning/app/shots/player-page-empty-1366x768.png`, `player-page-empty-1440x900.png`, `player-page-playing-1366x768.png`, `player-page-playing-1440x900.png`, `player-page-float-library-1366x768.png`, `player-page-float-library-1440x900.png`.
Fix after the first look: the empty page autofocused "Open file…", so its tooltip covered "Recent"; `autoFocus` removed (a page is not a dialog), re-shot and Read again: clean.

## Board self-check (PlayerV3.png vs player-page-playing-1366x768.png)
| element | board | app | status |
|---|---|---|---|
| Page pill | "● Player studio ▾" left | "● Player ▾" left | fixed (owner OP-2 wording "● Player ▾") |
| Title + Saved centred | yes | yes (item title) | match |
| Compare A/B in bar | yes | yes | match |
| Search box + Share review link | yes | menu-row Ctrl K; no share | MISSING: no review-link backend (unchanged from UX-player-full-studio-layout) |
| Viewer left, playlist right, transport below | yes | yes | match |
| Section/marker waveform strip, comments, loudness platform check | yes | no | MISSING: no backing features (unchanged, recorded by the earlier player fidelity tasks) |
| Status strip at bottom | yes | yes (now visible on the Player page; the old overlay covered it) | fixed |
Empty state has no board; it follows the Home/Library card look (tokens, shared Button).

## Docs / help
`docs/help/video/jobs-and-player.md`: "The Player page" and "The small floating player" sections with two real harness shots (`docs/help/video/images/player-page-empty-mirage.png`, `player-float-library-mirage.png`, copied with `npm run help:shot`).

## Not committed (pre-existing dirty paths, not mine)
The many planning/ paths dirty at session start (shots, queue deletions, roadmap, reports incl. planning/reports/UI-FEATURE-INVENTORY.md) were left untouched and uncommitted.

## Manager: delete
- `docs/help/video/images/player-launcher-mirage.png` (no longer referenced; the launcher is gone).
- `planning/app/checks/ux-player-real-page-probe.mjs` (untracked one-off probe; not committed).

## Follow-ups
- `planning/queue/3511a-UIREVIEW-UX-player-real-page.md` (UI review, Opus).
- `planning/queue/3511b-FIX-studioNav-music-command-allowlist.md` (pre-existing full-suite failure).
