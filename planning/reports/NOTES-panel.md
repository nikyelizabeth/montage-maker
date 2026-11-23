# NOTES-panel — Project notes UI slice (Notes panel shell)

Agent: claude-opus
Result: done
Release: project-notes · Lane A · harness paused (planning/NO-APP-HARNESS present: no app start, no app screenshots)

## Journey status
Music / Video / Music Video: a creator can now open **Notes** beside the studio, create a Notes or Lyrics document in one click, type, undo, and have it autosaved and sealed with the project. No existing journey stage changed.

## What / why
- **Notes panel** (`src/renderer/src/components/notes/NotesPanel.tsx`): docked on the right like Help/AI (beside an open AI panel it sits to its left); undock turns it into a movable, resizable box via the shared `ui/FloatingPanel` (clamped to the app window, which is itself kept in the display work area; re-fits on resize); Esc closes; tabs Document | All notes | Project docs; **+ Notes** / **+ Lyrics**; text editor (shared `TextArea`).
- **Storage = the project's existing Documents block** (`store/documentsEdits.newTextDocument` / `setDocumentText`): every change goes through `store.edit` → project history, so create is one undo step, typing is one coalesced undo step (`documents-text:<id>`), autosave/recovery are the normal project paths, `requires: ['documents-workspace']` is stamped, and in a protected project the record is created `protected: true` and the text rides the project encryption. No editor-private store, no new file format, no IPC.
- **View state only** in `store/notesPanel.ts` (open, docked/undocked box, tab, shown document id). localStorage holds only `{dock, float}` — never text, never ids.
- **Header Notes button** (`HeaderNotesButton` in `HeaderStudioBars.tsx`, placed after the jobs chip on the Video/Music Video and Music bars) runs `notes.togglePanel`; shows pressed state while open.
- **Commands** (`src/shared/commands.ts`): `notes.togglePanel`, `notes.newNotes`, `notes.newLyrics` — category Tools ⇒ held (not in `docs/automation/exposed-commands.json`), no shortcut, no arguments (note text can never be in a descriptor or audited args). Bound in `App.tsx`, listed in `store/menuItems.ts` `APP_COMMAND_IDS`; Ctrl K reaches all three.
- Panel renders only when unlocked, in the studio view (`view === 'montage'`: Video, Music, Music Video) and the project is not locked.

## Honest UI (unfinished parts not clickable)
- **All notes** tab: disabled, tooltip "All notes (filters, done, jump) is not built yet" (NOTES-all-view).
- Lyrics follow playhead, Insert current time, Sync to arrangement: **not shown** (NOTES-lyrics-follow).
- NOTES lane / badges and their on/off toggles: **not shown** (NOTES-timeline, NOTES-track-v2).

## Codex decisions
1. Lyrics are tagged **by document name** (`/lyric/i`). The contract's `LyricsMeta.kindTag` is not stored on text bodies (`cleanTextBody` keeps format/text/attachments only); adding it is a documents-contract change outside this slice's Owns. NOTES-lyrics-follow may move it to metadata.
2. The panel **overlays** the studio's right edge (the Help/AI pattern the task names) instead of shrinking the timeline as the boards show; reflowing the studio grid is a layout change across three studios, out of scope here.
3. Notes button on the studio bar only **from 1440 px** wide: `studioBarLayout` (src/shared/headerLayout.ts, outside Owns) does not budget it yet, so narrower windows reach Notes through Ctrl K. Follow-up: budget the button in the bar fit and add it to a menu (Tools/View in `src/shared/menuModel.ts`), and set its tier to Primary in `src/shared/commandOrganisation.ts` (today it gets the default tier A).
4. Panel only lists **plain text / Markdown** documents; scripts, mind maps, maths and PDFs show as "N more in Documents" (opens the Documents page).

## Fidelity table (boards ProjectNotes.png, ProjectNotes-video.png; app shots not possible: harness paused)
| Element | Board | App (from code) | Status |
|---|---|---|---|
| Notes button in studio bar | pink filled button before Help/Export | ghost button after jobs chip, pressed when open; ≥1440 px only | partial (decision 3) |
| Panel docked right | yes, timeline narrows | yes, overlays right edge | MISSING reflow (decision 2) |
| Header: title, Document / All notes / Project docs, ↗ undock, ✕ | yes | yes (All notes disabled) | fixed |
| + Notes (accent) / + Lyrics | yes | yes (primary / secondary) | fixed |
| "Autosave · undo" hint | small text | not shown (help-text rule; behaviour is real) | intentional |
| Doc title + Lyrics/Notes tag | yes | yes | fixed |
| Lyrics sections + timestamps, current line highlight | yes | plain text editor | later slice (NOTES-lyrics-follow) |
| Insert current time / Sync to arrangement | yes | not shown | later slice |
| NOTES lane, track/mixer badges, lane/badge toggles | yes | not shown | later slices |
| Undocked window inside work area | spec | FloatingPanel clamp + re-fit on resize | fixed |
| Esc closes | yes | yes | fixed |

## Tests (verbatim summaries)
- `npm run typecheck` → `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/notesPanel.test.tsx` → `tests 6 · pass 6 · fail 0` (helpers + float box inside 1366×728; create = one undo step, typing coalesced, undo removes block and `requires`; Lyrics tag + Project docs switching; protected project ⇒ `protected: true`; All notes disabled, Esc closes, undock/dock, localStorage holds no text; commands held, no shortcut, not in exposed-commands.json).
- AGENT-PROMPT UI gate: `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/notesPanel.test.tsx` → first run failed on the shortcut snapshot (3 new ids); `test/fixtures/shortcut-snapshot.json` updated with the three held, keyless entries; rerun: 119/119 pass.
- `npm run ui:inventory` → `inventory complete: no missing menu items or shortcuts` (574 commands; the regenerated inventory also picked up 10 earlier mixer commands that were missing from the committed copy).
- `npm run docs:map` → regenerated (3273 files).
- Full `npm test`: `tests 7599 · pass 7586 · fail 1 · skipped 12`; the one failure was `✖ the command map document lists every command id` (commands.test.ts) — fixed by adding the three ids to docs/spec/2026-11-03-ui-command-map.md; rerun `test/commands.test.ts` 29/29 pass.
- `npm run build` → built OK (main, preload, renderer).
- `npm run docs:map` regenerated after the last change.

## Touched modules
ui (src/renderer: App.tsx, components/Header.tsx, components/HeaderStudioBars.tsx, components/notes/NotesPanel.tsx, store/notesPanel.ts, store/menuItems.ts, styles.css), core (src/shared/commands.ts — notes commands only), tests (test/notesPanel.test.tsx, fixtures), docs/MAP.md, planning/reports/UI-FEATURE-INVENTORY.md.

## Not committed (pre-existing dirty files from other work)
The worktree had many uncommitted changes on entry (docs/HEALTH.md, planning/app/checks/*, planning/app/shots/*, planning/reports/*, test/ui/baselines/*, src/renderer/src/components/nodecomp/nodeEdit.ts and a nodecomp hunk in styles.css, docs/journeys/results/*). None were committed; only this task's hunk of styles.css was staged.

## Follow-ups
- UIREVIEW `2170a02a-UIREVIEW-NOTES-panel` is already in queue-hold (manager).
- Bar-fit budget + menu entry + Primary tier for Notes (decision 3) and docked reflow (decision 2): carry into the UIREVIEW fix round or NOTES-track-v2.
- App screenshots vs boards in every theme once the harness is resumed.
