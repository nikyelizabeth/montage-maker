## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) FIX-NOTES-timeline-review cp3
Done: cp1 (point chips show text), cp2 (clip-note tag shows note; inline ClipNoteEditor), cp3 (Notes lane / Badges toolbar chips); report written
Next action: none (task done); re-review planning/queue/2170a05b-UIREVIEW-NOTES-timeline-b.md runs next.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-NOTES-timeline-review
Release: project-notes
Lane: A
Size: small
Depends: UIREVIEW-NOTES-timeline
Owns: src/renderer/src/components/notes/, src/renderer/src/store/timelineNotes.ts, src/renderer/src/store/markerEdits.ts, src/renderer/src/components/TimelineView.tsx (clip-note tag + notes.clipNote only), src/renderer/src/components/music/ (Music studio sub-bar only, for the lane/badge toggles), test/notesTimeline.test.tsx, test/fixtures/ui-feature-inventory.json, planning/reports/UI-FEATURE-INVENTORY.md, docs/MAP.md, planning/reports/FIX-NOTES-timeline-review.md, planning/queue-hold/2170a05b-UIREVIEW-NOTES-timeline-fix.md
Must-not-touch: native/, project format/contracts (shared/music/projectNotes.ts schema), baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the three medium differences from planning/reports/UIREVIEW-NOTES-timeline.md (boards ProjectNotes.png, ProjectNotes-video.png).

## Checkpoints
1. **Point notes show their text** (board "cue VO"). Point chips draw the first line of the note (`timelineNoteChipText`), auto width with an ellipsis, capped by the space to the next chip on the same row (keep the 24 px minimum hit target; `laneChips` gives point notes a text width, e.g. up to ~140 px, and still stacks overlaps into rows). Done when: a `notesTimeline` test renders a point note whose chip contains its text and is wider than 24 px; two close point notes don't overlap (separate rows or capped width).
2. **Video clip-note tag shows the note** (board "reframe for lyric"). The tag shows the marker's note (first line, ellipsis) when it has one, and the name otherwise. `notes.clipNote` focuses the new marker's note field in Markers (or opens a small inline editor) so that typing fills the tag. No new project field. Done when: a test renders a range marker with `note` and the tag text equals the note's first line; a marker without a note still shows its name.
3. **Visible lane/badge toggles** (board "Notes lane Â· on" / "Badges Â· on" in the Music sub-bar, right side). Add two shared toggle chips (shared `Button`/toggle component, tokens only, `aria-pressed`) bound to `notes.toggleLane` and `notes.toggleBadges` through the command registry (no duplicate implementation). Manager decision: show them in the Music/Music Video sub-bar in Advanced mode and whenever the Notes panel is open; hide them in Quick mode (board caption "beginners: one Notes button"). With the lane on and no notes, the lane shows empty with its "+", so the first note can be made without Ctrl K. Done when: a component test finds both chips in Advanced mode, clicking "Notes lane" shows the empty lane with "+", and they are absent in Quick mode.

Optional if cheap (low): point/region chip colour per note type (cue = accent/blue, idea/change = `--warn`), tokens only, readable in all themes.

## Checks
`npm run typecheck`; `node --import ./test/ts-hooks.mjs --test test/notesTimeline.test.tsx`; the UI gate from AGENT-PROMPT rule 8; full `npm test` + `npm run build` before the last commit (CSS changes); `npm run ui:inventory`; `npm run docs:map:check`. Harness: if planning/NO-APP-HARNESS still exists, no app shots. Write "harness paused" and use `npm run mockup:shoot` if useful; otherwise re-shoot Music arrange (Mirage + Light + HC, 1366x768) and the Video timeline with a clip note, then compare with the boards. Respect AGENT-PROMPT rule 11: the tag never hides thumbnails.

## Follow-up (required)
Write planning/queue-hold/2170a05b-UIREVIEW-NOTES-timeline-fix.md (Status: queued, Model: opus, Agents: claude-opus, Kind: uireview, Depends: FIX-NOTES-timeline-review), copying the structure of the UIREVIEW-NOTES-timeline task: targets ProjectNotes.png and ProjectNotes-video.png, and checks only these three differences. This is the cap: one UIREVIEW, one FIX, one re-review. Anything still left goes to queue-hold polish, not another FIX.

## Manager decisions (from the review)
- No project format change: video clip notes stay Marker-based.
- Toggles are Advanced tier plus "Notes panel open"; Quick mode keeps the single Notes button.
- Lows not listed above (the "+" in the header, the 'auto' lane default, time-bound clip notes) are accepted as they are.

Commit rule: one validated commit per checkpoint, with a subject ending `(<Agent>)`; report planning/reports/FIX-NOTES-timeline-review.md.
