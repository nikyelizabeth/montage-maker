# UIREVIEW-NOTES-track-v2

Agent: Claude
Verdict: **PASS** (no high or medium differences; three low, none need a fix task)
Result: done

Basis: harness paused (planning/NO-APP-HARNESS), so there are no app shots. Boards ProjectNotes-badges.png and ProjectNotes.png were read as images. The app side was judged from `planning/reports/NOTES-track-v2.md`, `src/renderer/src/components/notes/trackNotes.css` and the three access points (Arrangement.tsx:1202, Mixer.tsx:881, MusicInspector.tsx:245). Nothing was run and no product code was changed.

## Difference table
| Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|
| Header badge | round count dot after track name; hidden when no notes | `tn-badge` after the name; 24 px target, ~16 px accent dot; hidden at 0 or when badges are off | none | - |
| Badge colour | orange / blue / purple per track | single accent fill, `--accent-fg` text (theme-safe, count first) | per-type colour absent; the popover chip carries type colour (change = warn, mix = violet) | low (documented; keeps contrast in all themes) |
| Header 2nd line "Audio · Idea + Change" | type summary under the name | track type only; `trackNoteTypesSummary` exists but is unused | missing summary line | low (secondary tier; the count is the primary signal, type is in the popover; fits NOTES-timeline header pass) |
| Popover title + chip | "Vox lead" + "Change later" chip | track name + chip of first open note's type | none | - |
| Type / Status selects | two selects side by side, no captions | two selects in a 2-column grid, labels visually hidden but kept for screen readers | none | - |
| Note textarea | one box | one box per note, Delete per note, `+ Add note`, Done (primary) | extended for several notes (board footer says "several notes per track") | none |
| Popover placement | anchored right of the header | `usePopoverPlace` keeps it inside the work area | none | - |
| Mixer badges | count dot beside strip name | same component; negative top margin nudges it beside the name | none visible; the board also lets the name and dot touch | none |
| Inspector entry | "inspector too" | "Notes · N open" or "Notes · add a note", always shown, opens the same popover | none | - |
| "Badges · on" chip, NOTES lane, lyrics panel | present | toggle lives in Command Search (`notes.toggleBadges`); chip and lane belong to NOTES-timeline | MISSING here, reason: separate slice | low |

## UX checks
- Duplicate controls: none. One component serves three surfaces and one command pair, so the registry is used.
- Priority tier: the badge appears only when open notes exist, so beginner chrome is unchanged. The Inspector entry is always present, so a track with no notes can still get one.
- Labels: the badge `aria-label` is "N open notes on {track}". Selects and textareas are labelled.
- Keyboard/focus: Esc closes and returns focus to the badge; Tab is trapped inside the popover; outside click or Done saves typed text first. Reported by the builder and tested in `notesTrackV2` 6/6; not re-run here.
- 1366x768: the popover is `min(320px, 100vw - 2*space-6)` wide and `max-height: min(70vh, 560px)` with scrolling, so it fits.
- Protected-tier deviations: none found.

## Follow-up
No fix task. The two missing items (header type summary, "Badges · on" chip) are already assigned to NOTES-timeline, so they are not rework here.
