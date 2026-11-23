# UIREVIEW-NOTES-panel — independent UI review of the Notes panel slice

Agent: claude-opus (reviewer; did not build NOTES-panel, commit a66997808)
Result: done (review complete) · Verdict: **FAIL (medium)** → one fix task queued
Harness paused (planning/NO-APP-HARNESS present): no app screenshots exist for this slice (NOTES-panel report lists none). The app side of the table below is judged from code: `src/renderer/src/components/notes/NotesPanel.tsx`, `HeaderStudioBars.tsx` (`HeaderNotesButton`), `Header.tsx:340-343`, `styles.css:9562-9604`, `src/shared/commands.ts:541-543`, `store/menuItems.ts:96`.

## Boards read (Read image, all four)
- planning/designs/concept/ProjectNotes.png (Music, Mirage, 1920×1080)
- planning/designs/concept/ProjectNotes-light.png (Music, Light)
- planning/designs/concept/ProjectNotes-video.png (Video, Mirage)
- planning/designs/concept/ProjectNotes-ultrawide.png (Music, 5120×1392)

App shots: none (harness paused). Every app-shot row is therefore "from code"; theme rows (Light vs Mirage) cannot be compared visually and are carried as a re-shoot item in the fix task.

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Notes button in studio bar | Pink filled button between Search and ? Help, on all three studios, every size ("beginners: one Notes button") | Ghost button after jobs chip; rendered only when `width >= 1440` (Header.tsx:343) | At the 1366×768 reference size the one beginner entry point is absent | **medium** |
| 2 | Menu entry for Notes | (menu row present; spec says Notes reachable) | `notes.togglePanel` is not in `src/shared/menuModel.ts`; Header comment claims "reach Notes from Tools" but no Tools item exists | Below 1440 px the only route is Ctrl K — not discoverable; comment is untrue | **medium** |
| 3 | Notes button style/position | Accent-filled, right cluster before ? Help | Ghost, left of estimate/page tabs | Placement/emphasis differs (flexible tier, but Primary control looks Secondary) | low |
| 4 | Command tier | Primary (beginner button) | default tier (no entry in `commandOrganisation.ts`) | Wrong priority tier | low |
| 5 | Docked panel vs timeline | Timeline/preview narrows; nothing hidden under the panel | `position: fixed; right: 0; width: 380px` overlay | Clip ends, ruler, mixer strip right side and Video preview edge are covered while Notes is open (rule 11: clip content must stay visible) | **medium** |
| 6 | Panel top edge | Starts below the studio bar + sub-toolbar row (y≈140 @1080) | `top: 48px` fixed | Likely overlaps the studio bar/sub-toolbar (cannot confirm without a shot) | medium (verify) |
| 7 | Header: Notes title, Document / All notes / Project docs, ↗ undock, ✕ | yes | yes; All notes disabled with tooltip | match (All notes honest-disabled) | — |
| 8 | + Notes (accent) / + Lyrics | yes | primary / secondary Buttons | match | — |
| 9 | "Autosave · undo", "Undock ↗ · Esc closes panel", "Paste works" hints | small hint text | not shown | intentional (help-text rule 2026-11-08) | — |
| 10 | Doc title + Lyrics/Notes tag | yes | name + accent Badge | match | — |
| 11 | "follows playhead", sections, timestamps, current-line highlight | yes | plain TextArea | MISSING — later slice NOTES-lyrics-follow | — (planned) |
| 12 | Insert current time / Sync to arrangement | yes | not shown | MISSING — later slice NOTES-lyrics-follow | — (planned) |
| 13 | NOTES lane, track/mixer badges, "Notes lane · on" / "Badges · on" toggles | yes | not shown | MISSING — later slices NOTES-timeline / NOTES-track-v2 | — (planned) |
| 14 | Esc closes | yes | onKeyDown on the panel only | Esc works only while focus is inside the panel; acceptable (focus moves into the editor on open) | low |
| 15 | Undocked box inside work area | spec | FloatingPanel clamp + refit | match | — |
| 16 | Light theme | light panel, readable accent text | tokens only (`var(--border)` etc.), no raw colours seen | likely fine; unverified without shot | — (re-shoot) |
| 17 | Ultrawide | wider panel, same layout | fixed `min(380px, 100vw)` | panel does not widen on ultrawide; board panel ≈ 500 px @5120 scaled | low |

## UX check
- Duplicate controls: none (one command, one button).
- Priority tier: Notes is the board's one beginner control but is hidden < 1440 px and tiered default (#1, #4).
- Labels: clear ("Notes", "+ Notes", "+ Lyrics", "Project docs").
- Command registry: three commands registered, held, Ctrl K reachable; no menu entry (#2).
- Clutter: low; hint lines correctly omitted.
- 1366×768: fails on #1/#2 (no visible entry point) and #5 (380 px overlay covers ~28 % of the timeline width).
- Keyboard/focus: caret placed in editor on open; Esc closes; IconButtons have labels. OK.

## Verdict
FAIL — medium differences #1, #2, #5, #6. No protected-tier (brand/menu row) deviation, so no high. Fix task: `planning/queue-hold/2170a02b-FIX-NOTES-panel-review.md` (requires re-review `2170a02c-UIREVIEW-NOTES-panel-fix.md`).

Naming deviation: the task text named the fix `2170a02a-FIX-…` and the re-review `2170a02b-…`; AGENT-PROMPT rule 9 (manager 2026-11-23, newer) requires own prefix + letter, so fix = 2170a02b, re-review = 2170a02c.

## Not done
- No app screenshots (harness paused) — reviewer could not compare pixels; fix task requires shots once the harness resumes, mockup shots meanwhile.
- No code changed (review only).
