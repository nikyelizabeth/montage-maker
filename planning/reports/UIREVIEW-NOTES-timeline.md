# UIREVIEW-NOTES-timeline

Agent: claude-opus
Verdict: **FAIL** (3 medium, 4 low; no high)
Result: done (fix task planning/queue-hold/2170a05a-FIX-NOTES-timeline-review.md written)

Basis: the harness is paused (planning/NO-APP-HARNESS), so there are no app shots to read. NOTES-timeline.md lists none either. I read the boards ProjectNotes.png and ProjectNotes-video.png as images. I judged the app side from the code: `components/notes/NotesLane.tsx`, `components/notes/trackNotes.css` (lines 103-170), `store/timelineNotes.ts` (NOTES_LANE_H 26, NOTES_CHIP_MIN_W 24), `TimelineView.tsx:3517-3529` (`notes.clipNote`) and `:4221-4240` (`tl-note-tag`), `store/markerEdits.ts:66-73`, `shared/commands.ts:548-553` and `store/menuItems.ts:96`. Nothing was run and no product code was changed.

## Difference table
| Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|
| Point note "cue VO" | chip about 140 px wide with its text readable on the lane | 24 px chip with an amber left edge and **no text**. The `title` and `aria-label` give only the time, so the text appears only in the double-click popover | The note content can't be seen on the lane, and point notes are the common "cue" case | **medium** |
| Video clip-note tag "reframe for lyric" | tag shows the note's words | tag shows the marker **name**. `notes.clipNote` always creates the name "Note" and the user types the text in the Markers *note* field, so by default every tag reads "Note" | The tag doesn't show the note; several tags can't be told apart | **medium** |
| "Notes lane · on" / "Badges · on" toggles in the Music sub-bar | visible chips at the right of the Arrange/Mix/Edit sub-bar | MISSING: Command Search only (`notes.toggleLane`, `notes.toggleBadges`, `notes.addTimelineNote`). The lane defaults to 'auto' and stays hidden until a note exists. Its "+" and double-click-to-add are on the hidden lane, so **the first timeline note can only be made from Ctrl K** | Discoverability: no visible way to start using the feature. NOTES-track-v2's review deferred the Badges chip to this slice, and this slice deferred it again | **medium** |
| Point note colour | blue chip (cue) next to an amber region | every chip is amber (`--warn`); type is shown only in the popover | no per-type colour | low |
| "+" in lane header | not on board | 24 px ghost "+" | an extra control, but discoverable and small | low (accepted) |
| Lane default | lane on | 'auto' (shown when notes exist) | keeps beginner chrome minimal, matching the board caption "beginners: one Notes button" | low (accepted, but see the medium toggle row) |
| Video clip note bound to time, not clip | "clip region note on V1" | range marker matched to the clip span; if the clip moves, the tag falls back to row 0, or disappears when the note is empty | data model choice (no format change) | low (follow-up idea, already recorded by the builder) |
| NOTES lane position, title, band | thin row under the ruler, amber "NOTES", faint amber band | row first in the lanes, `--warn` bold title, 8 % fill / 30 % border band | none | - |
| Region note bar | amber-edged bar with its first line of text | amber bar over the range with `timelineNoteChipText` (ellipsis) | none | - |
| Click jumps playhead | spec | `onJump(n.start)` for chips; `jumpToMarker` for video tags | none | - |
| Video clip content | clips readable under the tag | tag is a small `z-index:2` box at the marker start, max-width 220 px; filmstrip thumbnails stay visible (AGENT-PROMPT rule 11 respected) | none | - |
| Status bar caption, top caption | board SPEC text | not built (by rule) | none | - |

MISSING items: the sub-bar lane/badge toggles (medium above). The video Notes panel "Coast — Edit notes" was already built by NOTES-panel and is not in this slice.

## UX checks
- Duplicate controls: none. One popover serves click, F2 and "+"; the commands are registered once (`shared/commands.ts:548-553`).
- Priority tier: the lane toggle is Secondary on the board (sub-bar), but the app puts it in the Rare tier (Ctrl K only). This is the medium discoverability row.
- Labels: "NOTES", "Add a timeline note", and the popover title "New note"/"Note" plus "Region/Point at x s" are clear. "Note on clip…" in Command Search is clear.
- Command registry: all actions are registered and held (no arguments, no note text); fine.
- Clutter: the lane is thin (26 px per row) and hidden without notes; fine.
- 1366x768: the lane adds 26 px per overlap row; the popover uses `usePopoverPlace` (work-area safe); fine.
- Keyboard/focus: chips are buttons (Enter jumps, F2 edits); the popover traps Tab, Esc closes and returns focus. The video tag is reachable by Tab, but editing it opens Markers rather than the note itself (low).
- Protected-tier deviations: none.

## Follow-up
ONE fix task: planning/queue-hold/2170a05a-FIX-NOTES-timeline-review.md (3 mediums). It requires the re-review 2170a05b-UIREVIEW-NOTES-timeline-fix.md. This is the cap: one UIREVIEW, one FIX, one re-review. The lows are not in the fix task, except point-note colour, which is optional if cheap.
