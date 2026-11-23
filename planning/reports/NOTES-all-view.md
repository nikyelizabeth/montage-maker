# NOTES-all-view — All notes tab of the Notes panel

Agent: claude-opus
Result: done

## Runner autocheck fix (2026-11-23)
The runner's typecheck after 0a10aed failed: `test/notesAllView.test.tsx(126,16)/(133,17): TS2531 Object is possibly 'null'`.
Fix (test only): the `section()` helper casts to `NonNullable<…>` after asserting `status === 'ok'`. After the fix:
`npm run typecheck` exit 0 (no output from tsc); `test/notesAllView.test.tsx` tests 5 pass 5 fail 0.

## Journey status
Notes while composing: open Notes → All notes → filter by track / type / status → tick done → Jump. Complete in code and
component tests; no journey stage regressed (notesPanel, notesTimeline, notesTrackV2, notesLyricsFollow all green).

## What / why
- `src/renderer/src/components/notes/allNotes.ts` (new, pure): one row list of every typed note in the project —
  music track notes (v2 + the legacy strip note, display-only), NOTES-lane timeline notes, video clip notes (range markers
  with a note). Filters: scope (All tracks / each track with notes / Timeline / Video), type (only the types in use),
  status (Open / Done, click again = all). Stale filters (track or type gone) fall back to all. Honest locks:
  `doneLockedReason` (legacy strip note, video clip notes: no done status in their model), `jumpBlockedReason`
  (music notes jump from Music, video clip notes from Video / Music Video).
- `src/renderer/src/components/notes/AllNotesList.tsx` (new) + `allNotes.css`: chip rows (shared `Button` with
  `selected`/aria-pressed), one card per note: shared `Checkbox` (label = note title, `locked` + truthful tooltip when
  it cannot change), type chip (same `tn-chip tn-type-*` as the badge popover), meta line (where · detail · status),
  `Jump →`. Ticks write through `updateTrackNote` / `updateTimelineNote` (one undo step: "Mark … note done" /
  "Reopen … note"). Jump: timeline note → Music playhead (`jumpToTimelineNote`, Music Video follows); track note →
  opens that track's note popover on its header (`requestTrackNotes`); video clip note → preview seek (`jumpToMarker`).
- `NotesPanel.tsx`: All notes tab enabled (was disabled "not built yet"), renders `AllNotesList`.
- `store/notesPanel.ts`: `showAllNotes()`. `store/timelineNotes.ts`: `jumpToTimelineNote(id)`; status-only edits get
  "Mark timeline note done" / "Reopen timeline note" undo labels (same pattern as track notes).
- Command `notes.allNotes` ("All notes", Tools; HELD from automation, no args, no shortcut, no note text; App binds it,
  menuItems App-bound list). Fixtures: shortcut snapshot row, ui-feature-inventory (`npm run ui:inventory`),
  ui-command-map row, docs/MAP.md regenerated.
- Note text never in logs, errors, undo labels or command descriptors (test asserts descriptor + no `console.` in list).

Touched modules: renderer Notes panel (components/notes), renderer stores notesPanel / timelineNotes, shared command
registry (notes entry only), App command binding. No project format change (reads existing fields only).

## Tests (verbatim counts)
- `node --import ./test/ts-hooks.mjs --test test/notesAllView.test.tsx` → tests 5, pass 5, fail 0.
- notesPanel + notesTimeline + notesTrackV2 + notesLyricsFollow → first run 27/28: `✖ All notes is not clickable yet;
  Esc closes; undock and dock` (`false !== true` at notesPanel.test.tsx:233 — the old test pinned the disabled tab).
  Updated that test to the new behaviour (tab clickable, empty state shows); notesPanel rerun 9/9 pass.
- UI gate (AGENT-PROMPT 8) `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts
  test/uiSecurity*.test.ts`: first run failed on the shortcut snapshot "command id set changed" (new id); fixture row
  added; rerun tests 113, pass 113, fail 0.
- `npm run typecheck` → ok.
- Full `npm test` → exit 0: tests 7629, pass 7617, fail 0, skipped 12.
- `npm run build` → ok. `npm run docs:map` → regenerated; `npm run docs:map:check` → "docs/MAP.md is current."
- `npm run ui:inventory` → "inventory complete: no missing menu items or shortcuts".

## Dirty files on entry (not committed by this task)
docs/HEALTH.md, src/renderer/src/components/nodecomp/nodeEdit.ts, src/renderer/src/styles.css, test/ui/baselines/*.png,
planning/app/checks/*, planning/app/shots/*, planning/AGENT-PROMPT.md, planning/CODEX-TASK.md (task file only), untracked
docs/journeys/results/*, docs/FLAKY.md.add — left untouched.

## In-app checks
Harness paused (planning/NO-APP-HARNESS exists): no app start, no app screenshots. Verified with jsdom component tests
(render, chip filtering, tick = one undo step, locked ticks never write, disabled video Jump tooltip, track Jump opens the
popover). The UIREVIEW (2170a06a, queue-hold) judges from board + code.

## Fidelity table (ProjectNotes-all.png vs what the code draws; app shot not possible while the harness is paused)
| Element | Board | App | Status |
|---|---|---|---|
| Tabs Document / All notes / Project docs | All notes selected | same tabs, All notes now clickable | fixed |
| + Notes / + Lyrics row | shown above filters | same (shared create row) | match |
| Scope chips | All tracks, Vox lead, Keys, Drums | All tracks + each track that has notes (arrangement order), + Timeline / Video when they have notes | match (Timeline moved here, see next row) |
| Status chips | Open, Done on the scope row | same row, toggle (second click = all) | match |
| Type chips | Idea, Change later, Lyric, Timeline | types actually used (contract order); "Timeline" is a source, so it sits with the scopes | deviation (Flexible: grouping) |
| Note card | tick, bold title, type chip, meta "Vox lead · open", Jump → right | same structure; shared Checkbox + tn-chip; meta adds detail ("region", "strip note") | match |
| Timeline card meta | "Timeline · region" | "Timeline · region · open" | low |
| Done tick | green filled box | shared `ui-check` checked (theme accent) | low (shared component, all themes) |
| Video clip card | "Reframe for lyric · Idea · Video · V1 clip" | no type chip (markers have no type), "Video · clip"; tick locked with tooltip "Video clip notes have no done status yet" | MISSING-with-reason: no new project field in this slice (honest UI) |
| Video Jump in Music | (not shown) | disabled, tooltip "Switch to Video or Music Video to jump to this clip note" | honest UI |
| Status bar hint "All notes · filter by track / type / status · Jump seeks playhead" | footer text | not built | by rule (help text stays out of the way) |
| Empty states | — | "No track, timeline or clip notes in this project yet." / "No notes match these filters. Show all" | added |

## Decisions (Codex decision)
- Video clip notes are shown (they are notes) but with no type and a locked tick: the Marker model has no type/status,
  and adding fields is a project-format change outside this slice. Safest = show honestly, never fake a status.
- Track-note Jump opens that track's note popover (a track note has no time); Music only, disabled elsewhere with a
  tooltip. Timeline/video Jumps seek the playhead.
- Filters are session-only component state (never persisted, never note text).
- Legacy strip note: listed (never migrated), tick locked (it has no status), like the badge popover.

## Deviations
- Files outside the literal Owns required by the gates: `test/notesAllView.test.tsx` (new), `test/notesPanel.test.tsx`
  (one test updated to the new behaviour), `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`,
  `planning/reports/UI-FEATURE-INVENTORY.md`, `docs/spec/2026-11-03-ui-command-map.md`, `docs/MAP.md`,
  `src/renderer/src/App.tsx` + `store/menuItems.ts` (command binding, inside src/renderer).
- No ProjectNotes-all app shot: harness paused (rule 10).

## Follow-ups
- UIREVIEW 2170a06a-UIREVIEW-NOTES-all-view already queued in hold by the manager (no new file needed).
- Help page + harness shots: NOTES-help once the harness is back.
- Optional later: type/status on video clip notes (needs a Marker field + migration review) — not queued.
