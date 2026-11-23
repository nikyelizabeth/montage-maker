# FIX-NOTES-panel-review — fixes for UIREVIEW-NOTES-panel (medium #1, #2, #5, #6; low #3, #4, #17)

Agent: claude-opus
Result: done
Harness paused (planning/NO-APP-HARNESS present): no app screenshots. Evidence = unit/component tests, typecheck, full npm test and build (below). Boards re-read: ProjectNotes-video.png (Notes button position/emphasis, panel top edge, narrowed timeline).

## Journey status
Notes journey (open Notes from a studio → write notes/lyrics → saved with the project) is now reachable at 1366×768 on every studio bar and from Tools › Notes; no regressions to other journeys known (full suite below).

## Touched modules
- `src/shared/headerLayout.ts` — `studioBarLayout` budgets `notes` (66 px), `STUDIO_BAR_ACTION_ORDER` gains `notes` before `export`.
- `src/shared/commandOrganisation.ts` — `notes.togglePanel: 'primary'`.
- `src/shared/menuModel.ts` — Tools › Notes.
- `src/renderer/src/components/Header.tsx`, `HeaderStudioBars.tsx` — Notes from the fit (no `width >= 1440` gate), drawn before Export, `kind="primary"`; More › Notes when the fit moves it there.
- `src/renderer/src/store/notesPanel.ts` — `notesPanelWidth`, `notesDockAttr`.
- `src/renderer/src/components/notes/NotesPanel.tsx`, `App.tsx`, `styles.css` — docked panel is a column of the `.app` grid.
- Tests: `test/headerLayout.test.ts`, `test/studioRegistry.test.ts` (parity reference gets `notes: false`), `test/notesPanel.test.tsx`, fixtures `ui-feature-inventory.json`, `shortcut-snapshot.json` (Notes now has menu path Tools).

## Commits
- b516a7d53 cp1 Notes button budgeted, before Export, Primary tier
- 98aacc6d8 cp2 Tools › Notes menu entry, inventory regenerated
- 7184644be cp3+cp4 docked panel as grid column, width clamp 380–520 px
- (this commit) report, STATE, log

## Difference table (re-compared against the boards, from code + tests)
| # | Element | Board | App now | Status |
|---|---|---|---|---|
| 1 | Notes button on studio bars | accent button on all three studios at every size | Drawn at every width on Video, Music, Music Video (budgeted in `studioBarLayout`); test at 1366/1440/1920 × 3 studios × song on/off | fixed (see decision D1 for the song-loaded Music Video bar) |
| 2 | Menu entry | reachable | Tools › Notes, checked while open; inventory complete | fixed (D2) |
| 3 | Style/position | accent fill, right cluster before Help/Export | `Button kind="primary"`, immediately before Export (shared action order); Music bar: before Export mix | fixed (no "? Help" button exists on our bars, so "before Export") |
| 4 | Tier | Primary | `'notes.togglePanel': 'primary'` (inventory: video/combined primary) | fixed |
| 5 | Docked panel vs timeline | studio narrows | `.app[data-notes-docked]` grid column: studio content in column 1 (narrower), panel in column 2; header and status strip span both; beside AI a third column keeps the AI room. Thumbnails/waveforms/note previews are not covered (rule 11) | fixed |
| 6 | Panel top | below studio bar | panel sits in grid row 2: starts right below the header (studio bar), ends above the status strip; no fixed `top: 48px` when docked | fixed (the board's sub-toolbar row Edit/Color/Audio belongs to the studio content, so it narrows with it rather than running under the panel) |
| 17 | Ultrawide | wider panel | `--notes-w: min(clamp(380px, 10vw, 520px), 100vw)` = `notesPanelWidth` (5120 → 512 px) | fixed |
| 14 | Esc only inside panel | — | unchanged (low, acceptable per review) | not in scope |
| 11–13 | lyrics follow, Insert time, NOTES lane, badges | — | later slices (manager decision) | not in scope |

## Decisions (Codex decision)
- D1: the song-loaded Music Video bar is measured to ~1 px slack at 1440 (TIMECODE kept there by POLISH-B5) and has no room at 1366 either. Rather than drop TIMECODE or collapse the transport, Notes moves into that bar's More menu (More › Notes, checked) in that one case; it stays in Tools › Notes and Ctrl K. Every other bar (Video, Music, Music Video without a song) shows the button at 1366+ with nothing else moving.
- D1b: with Notes on the bar, the estimate chip is budgeted at its drawn short width (69 px, measured in POLISH-B5) below 1440 instead of 150 px; without Notes the fit is unchanged (pre-B2 parity test still green). Otherwise Notes would have pushed AI off the Music bar at 1366 (Music has no More menu).
- D2: Tools, not View — the command's category is Tools and the original Header comment already pointed there.
- D3: docked layout via the `.app` grid (column) instead of a measured right inset: no resize listeners, the panel top/bottom follow the real header/status strip heights at every scale.

## Tests (actual output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `test/headerLayout.test.ts` + `test/studioRegistry.test.ts`: `tests 21 pass 21 fail 0`.
- `test/notesPanel.test.tsx`: `tests 9 pass 9 fail 0` (new: docked column / closed / undocked component test, width helper, Tools › Notes checked + Primary tier).
- `test/notesPanel.test.tsx test/menuItems.test.ts test/commands.test.ts`: `tests 40 pass 40 fail 0`.
- `npm run ui:inventory`: `inventory complete: no missing menu items or shortcuts`.
- AGENT-PROMPT rule 8 UI gate (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): first run `tests 113 pass 112 fail 1` — `shortcut/menu changed for notes.togglePanel` (expected: new Tools menu path); fixture updated; rerun `shortcutSnapshot` 1/1 pass.
- Full `npm test`: `tests 7605 pass 7592 fail 1 skipped 12`. The one failure: `test\timelineVisual.test.ts` "30-track fixture: planning one frame stays under 16 ms at every zoom (35.5456ms)" — a timing budget, run while `npm run build` was running in parallel; rerun of the file alone: `tests 7 pass 7 fail 0` (13.59 ms). Not related to this change (timeline planning code untouched). Flaky-under-load candidate for docs/FLAKY.md (left to the next QA task, which owns that file).
- `npm run build`: ok (electron-vite, main/preload/renderer built; only pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings).

## Not done / follow-ups
- App screenshots at 1366/1920 × Mirage/Light (harness paused). The queued re-review `planning/queue/2170a02c-UIREVIEW-NOTES-panel-b.md` (manager-written, Depends FIX-NOTES-panel-review) already covers checkpoint 6, so no second re-review file was written (it would duplicate it).
- Mockup shots: none — no HTML mockup of this layout exists and boards are unchanged; `mockup:shoot` only re-shoots boards.
- `notes.togglePanel` needs `workspace:montage`, which hides it (Tools › Notes and Ctrl K) in the Music studio; the Music bar button still works (runs the binding directly). Low; a fix needs a new studio need key in `commands.ts` (out of this task's bounded Owns) — listed for the re-review/manager.
- Pre-existing uncommitted changes from others left untouched: `styles.css` (two `design-check-allow` comments in `.nodecomp-*`, set aside during my commit and restored), `nodecomp/nodeEdit.ts`, many planning/ and baseline files.
