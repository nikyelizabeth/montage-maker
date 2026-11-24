# FIX-NOTES-timeline-review

Agent: claude-opus
Result: done
Journey status: unchanged (no journey stage regressed; the Music and Video note journeys gain visible entry points).

Fixes the three medium differences from planning/reports/UIREVIEW-NOTES-timeline.md (boards ProjectNotes.png, ProjectNotes-video.png).

## What and why
| # | Difference (review) | Fix | Touched |
|---|---|---|---|
| cp1 | Point note "cue VO" was a 24 px chip with no text | Point chips now show the note's first line (`timelineNoteChipText`, CSS ellipsis). New pure `pointChipWidth(text)` sizes the chip to the text, at least 24 px (the hit target) and at most 140 px (`NOTES_POINT_MAX_W`). `laneChips` caps the width at the space before the next note (2 px gap) when that space is still ≥ 24 px. Otherwise it keeps the whole chip and the existing row stacking moves the next chip to the next row. The aria-label still gives only the place, never the note text | store/timelineNotes.ts, notes/NotesLane.tsx, notes/trackNotes.css |
| cp2 | The video clip-note tag showed the marker name ("Note") | The tag shows the marker's `note` first line (ellipsis) via the new `clipNoteTagText`, and falls back to the name. `notes.clipNote` now uses `addClipNoteMarker` (same single "Add marker" undo step) and opens a new inline **ClipNoteEditor** on the new marker, with the note field focused, so typing fills the tag right away. Double-clicking a tag opens the same editor. Edits go through `setClipNoteText` (`marker.set` op, coalesced "Marker note" step, same as the Markers list). "Markers…" opens the full list. No project field added | store/markerEdits.ts, notes/ClipNoteEditor.tsx (new), TimelineView.tsx (tag text, notes.clipNote, editor mount), notes/trackNotes.css |
| cp3 | No visible lane/badge toggles; the first timeline note needed Ctrl K | New shared-component chips **"Notes lane · on/off"** and **"Badges · on/off"** (`Button` with `selected` → `aria-pressed`, tokens only) at the right end of the Music arrangement toolbar and of the Music Video bar tools. A click runs `runCommand('notes.toggleLane' / 'notes.toggleBadges')`, so they share the registry implementation. Shown in Advanced mode or whenever the Notes panel is open, hidden in Quick mode (manager decision). Turning the lane on with no notes shows the empty lane with its "+" | notes/NotesToggles.tsx (new), music/Arrangement.tsx (toolbar only), notes/trackNotes.css |

Optional (low) per-type chip colour: **not done**. The schema has no "cue" type (types: idea, change, lyric, instrument, mix, other), and the schema (shared/music/projectNotes.ts) is in Must-not-touch. All chips stay amber.

## Commits
- 142878370 FIX-NOTES-timeline-review cp1
- 1495cd1cf FIX-NOTES-timeline-review cp2
- (cp3 commit: this report's commit, see CODEX-LOG)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/notesTimeline.test.tsx`: tests 8, pass 8, fail 0. New tests: point chip text + width > 24, cap / stack layout with no overlap in a row, `clipNoteTagText` note vs name, `addClipNoteMarker` + editor focus + typing fills the note + one coalesced undo, chips present in Advanced / absent in Quick / present with the Notes panel open, and "Notes lane" click shows the empty lane with "+".
- `npm run typecheck`: ok (no output).
- UI gate (AGENT-PROMPT rule 8: qaUi, shortcutSnapshot, automation*, uiSecurity*): tests 113, pass 113, fail 0.
- `npm test`: tests 7631, pass 7619, fail 0, skipped 12.
- `npm run build`: ok (electron-vite, renderer built in 1.50 s).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (582 commands; fixture unchanged, no new commands).
- `npm run docs:map:check`: was stale, so I ran `npm run docs:map` (3286 files) and committed docs/MAP.md.

Note: the working tree already had dirty files that are not mine when I started (src/renderer/src/styles.css, components/nodecomp/nodeEdit.ts, test/ui/baselines/*, many planning/reports/*, docs/HEALTH.md). I did not commit them. The full test run and build ran with them present.

## In-app checks
Harness paused (planning/NO-APP-HARNESS): no app shots. Self-check against the boards (read as images) is based on the code:

| Element | Board | App (code) | Status |
|---|---|---|---|
| Point note chip | "cue VO" chip about 140 px wide with its text | text chip, auto width up to 140 px, ellipsis, amber | fixed |
| Point chip colour | blue (cue) | amber (no cue type in schema) | MISSING (schema in Must-not-touch; low, optional) |
| Video clip-note tag | "reframe for lyric" (the note) | note first line, else name | fixed |
| Typing a clip note | (spec) | inline editor opens focused after Note on clip… / double-click | fixed |
| Sub-bar toggles | "Notes lane · on", "Badges · on" at the right of the Arrange/Mix/Edit row | same labels, right end of the arrangement toolbar (Music) / bar tools (Music Video), Advanced or Notes panel open | fixed (placement: the app's Arrange/Mix/Edit tabs live in the studio bar (HeaderStudioBars.tsx, outside Owns), so the chips sit in the arrangement toolbar row directly below it) |
| Clip thumbnails / waveforms | visible | tag and editor sit on top; nothing hidden (rule 11) | ok |

## Decisions
- Codex decision: I did **not** write planning/queue-hold/2170a05b-UIREVIEW-NOTES-timeline-fix.md. The manager has already queued the re-review as planning/queue/2170a05b-UIREVIEW-NOTES-timeline-b.md (Depends: FIX-NOTES-timeline-review, Status: ready). A second file would make two re-reviews and break the one-UIREVIEW / one-FIX / one-re-review cap.
- Codex decision: MarkersPanel.tsx is outside Owns, so "focus the note field" is done with the task's alternative, a small inline editor in components/notes/.
- Codex decision: the tag double-click now opens the inline editor instead of Markers (closes the review's low "editing opens Markers rather than the note itself"); Markers stays one click away ("Markers…").
- Feature inventory: the commands are unchanged and already listed. The new toolbar chips are access points to `notes.toggleLane` / `notes.toggleBadges`. The hand-maintained "Surfaces outside the registry" text is hard-coded in scripts/ui-audit/inventory.ts (outside Owns), so it is not updated. Follow-up for the manager: add "Music arrangement toolbar: Notes lane / Badges chips; Video timeline: inline clip-note editor".

## Follow-ups
- Re-review: planning/queue/2170a05b-UIREVIEW-NOTES-timeline-b.md (already queued).
- Not done (polish, queue-hold if wanted): per-type chip colour needs a schema type for "cue" (owner/manager decision on the type list).
