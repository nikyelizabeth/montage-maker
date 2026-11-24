# NOTES-timeline — report

Agent: claude-opus
Result: done
Journey status: Music / Music Video: a song can now carry point and region notes on a NOTES lane, and clicking a note jumps the playhead there. Video: a note can be put over a clip (range marker) and its tag on the clip row jumps there. No passing journey stage changed.

## What and why
Project notes UI slice 5 (ProjectNotes.png, ProjectNotes-video.png): timeline notes for Music, clip notes for Video, Jump.

### Checkpoint 1 — NOTES lane (Music, Music Video)
- `src/renderer/src/store/timelineNotes.ts` (new): pure helpers (`applyTimelineNotes`, `laneChips` layout with overlap rows and a 24 px minimum for point notes, `nextTimelineNote`, `timelineNoteChipText`, `notesLaneShown`), one-undo-step edits (`addTimelineNote` / `updateTimelineNote` / `removeTimelineNote`, scope `music`, cleaned by the contract's `cleanTimelineNotes`, so `musicUsesProjectNotes` stamps `requires: ['project-notes']` on save), `jumpToNextTimelineNote`, and the lane view state (pref auto/on/off in localStorage, add/edit requests; never note text).
- `src/renderer/src/components/notes/NotesLane.tsx` (new): the thin NOTES row under the ruler, above the tracks. Region notes are amber bars with their first line of text, point notes are short chips. Click = jump (Music playhead; Music Video follows through `musicSeekedLinked`). Double-click / F2 = popover (type, status, text, Delete, Done; Esc closes; focus trap). "+" in the lane header or double-click on empty lane = new note at the playhead (over the loop range when the loop is on) or at the clicked place. Empty drafts are dropped.
- `Arrangement.tsx`: one line renders `<NotesLane>` before the music section row.
- CSS in `components/notes/trackNotes.css` (tokens only: `--warn`, `--panel`, `--text`, `--radius-sm`, `--border-thin`, `--space-*`).

### Checkpoint 2 — Video clip notes
- Codex decision: no new project field. Video clip notes use the existing timeline Marker model (`t`, `end`, `name`, `note`), so they save, undo, list in Markers and export with the chapters list exactly like markers do today. Safest option: no format change, no migration.
- `store/markerEdits.ts`: `jumpToMarker(id)`, `clipNoteRow` (a range marker whose span matches a clip sits on that clip's row) and `isClipNoteMarker` (range marker with a note, or one that spans a clip).
- `TimelineView.tsx`: a `tl-note-tag` button per clip-note marker on the shared states layer, on top of the clip (thumbnails stay visible around it; colour is a small tag, not a fill). Click jumps, double-click opens Markers. Local command `notes.clipNote` adds a range marker "Note" over the selected clip(s) and opens Markers to type the note.

### Checkpoint 3 — Shared components, commands, UI gate
- Shared `Button`, `Select`, `TextArea`, `useMenuDismiss`, `usePopoverPlace`; no raw buttons/inputs; no new colours.
- Held commands (Tools, Command Search only, no arguments, never note text, no shortcut): `notes.toggleLane`, `notes.addTimelineNote`, `notes.nextTimelineNote` (App-bound, listed in `menuItems.ts` APP_BOUND), `notes.clipNote` (local, TimelineView). Not in `docs/automation/exposed-commands.json`.
- Fixtures/docs required by the gates: `test/fixtures/shortcut-snapshot.json` (4 rows), `test/fixtures/ui-feature-inventory.json` + `planning/reports/UI-FEATURE-INVENTORY.md` (`npm run ui:inventory`), `docs/spec/2026-11-03-ui-command-map.md` (one row), `docs/MAP.md` (regenerated).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/notesTimeline.test.tsx` → tests 6, pass 6, fail 0.
- UI gate `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` + notesTimeline + notesTrackV2 → all dots, 0 failures (first run failed only on the shortcut snapshot "command id set changed" for the 4 new ids; fixed by adding the rows).
- `npm test` → tests 7624, pass 7612, fail 0, cancelled 0, skipped 12.
- `npm run typecheck` → ok. `npm run build` → ok. `npm run ui:inventory` → "inventory complete: no missing menu items or shortcuts". `npm run docs:map:check` → "docs/MAP.md is current."

## In-app checks
Harness paused (planning/NO-APP-HARNESS exists): no app start, no app screenshots. Verified with component tests (jsdom render of the lane: hidden without notes, chips, jump, edit, delete, draft, Esc) and pure tests. The UIREVIEW (2170a05a, in queue-hold) judges from boards + code.

## Fidelity table (board vs what the code draws; self-check from the board PNGs, app shots not possible while the harness is paused)

| Element | Board | App | Status |
|---|---|---|---|
| NOTES lane position | thin row under the bar ruler, above Vox lead | row rendered first in arrangement lanes, under the ruler | fixed |
| Lane title | amber "NOTES" | amber (`--warn`) bold "NOTES" in the sticky header | fixed |
| Lane band | faint amber band across the lane | `notes-lane-band` amber 8 % fill, 30 % border | fixed |
| Region note | amber-edged bar with text "bars 17–24 · try strings here" | amber bar over the range with the first line of the note | fixed |
| Point note "cue VO" | small blue chip with text | point note = 24 px amber chip with a strong left edge, no text (text on hover via the popover/double-click) | Codex decision: point notes have no width to show text; text stays readable in the popover. Low |
| Click jumps playhead | spec "click jumps playhead" | click → `locateMusic(start)` (+ Music Video video follows) | fixed |
| "+" add in lane header | not on board | "+" ghost button (24 px) in the lane header | Codex decision: discoverable creation; Command Search has "Add timeline note" too |
| "Notes lane · on" / "Badges · on" toggles in the studio sub-bar | on board | Command Search toggles (`notes.toggleLane`, `notes.toggleBadges`) | MISSING (deferred): the sub-bar belongs to the studio bar layout; Help text rule keeps chrome minimal; beginner default is the Notes button only. Low |
| Lane default | "Notes lane · on" on the board; NOTES text: beginner default = Notes button only | 'auto': lane shows when the song has notes; on/off pref saved | Codex decision (safest: no extra row for beginners) |
| Video clip note tag "reframe for lyric" on V1 at the playhead | amber tag over V1 | `tl-note-tag` amber tag on the row of the clip the note marker spans, showing the marker name | fixed |
| Video Notes panel "Coast — Edit notes" | Notes panel Document tab | existing Notes panel (NOTES-panel slice), unchanged | already built |
| Status bar "clip region note on V1" | board caption | not built (SPEC text, never built into the app) | by rule |

## Deviations / decisions
- Video clip notes reuse Marker (no `clipId` link): a note follows its time range, not the clip, if the clip is moved. Recorded as a follow-up idea, not a bug (a clip-bound note needs a contract change outside this task's Owns).
- Point notes show no text on the lane (see table).
- Files outside the literal Owns edited because the gates require them: `src/renderer/src/store/markerEdits.ts` and `TimelineView.tsx` are inside `src/renderer/`; `test/notesTimeline.test.tsx` (new), `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md`, `docs/spec/2026-11-03-ui-command-map.md`, `docs/MAP.md`.

## Follow-ups
- UIREVIEW 2170a05a-UIREVIEW-NOTES-timeline is already in queue-hold (Manager decisions); no new queue file written.
- NOTES-all-view (next slice) lists timeline notes with filters and Jump.
- Help page + harness shots: NOTES-help (lane B) once the harness is back.

## Commits
See CODEX-LOG line (sha in Output of the task file).
