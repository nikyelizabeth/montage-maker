# UIREVIEW-NOTES-all-view — independent review of the All notes tab

Agent: claude-opus
Result: done
Verdict: **PASS** (no high or medium differences; low items listed for the manager and NOTES-help)

## Evidence used
- Board: `planning/designs/concept/ProjectNotes-all.png` (read as an image).
- App shots: **none exist**. Harness paused (planning/NO-APP-HARNESS, AGENT-PROMPT rule 10); NOTES-all-view's report lists no
  shots. Judged from code instead: `src/renderer/src/components/notes/AllNotesList.tsx`, `allNotes.ts`, `allNotes.css`,
  shared `ui.css` (`.ui-btn.is-selected`), and the builder's test counts (notesAllView 5/5, UI gate 113/113, npm test 0 fail).
- No fidelity side-by-side composed (no app image to compose). No images added to planning/reports/fidelity/.

## Difference table (board vs app as drawn by the code)
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Panel tabs | Document / All notes (selected) / Project docs | same tabs; All notes enabled and selectable | none | — |
| Create row | + Notes (primary) / + Lyrics, "Autosave · undo" | shared create row, unchanged | none | — |
| Scope chips | All tracks, Vox lead, Keys, Drums | All tracks + each track that has notes, + Timeline / Video when present | Timeline moved from the type row to the scope row (it is a source, not a type) | low (Flexible: grouping) |
| Status chips | Open, Done at end of scope row | same place; toggle, second click = all; tooltips say so | none | — |
| Type chips | Idea, Change later, Lyric, Timeline | only the types in use, contract order | Timeline not here (see above); unused types hidden | low |
| Selected chip | filled accent pill | shared `.ui-btn.is-selected` soft tint + accent border + bold | weaker fill than board, but shared component, all themes | low |
| Note card | tick, bold title, type chip, meta "Vox lead · open", "Jump →" right | same structure (shared Checkbox, `tn-chip tn-type-*`, ghost Button) | none | — |
| Timeline card meta | "Timeline · region" | "Timeline · region · open" | extra status word (consistent with other cards) | low |
| Done tick | green filled box | shared `ui-check` checked (theme accent); done title muted | colour differs; shared component | low |
| Video clip card | "Reframe for lyric · Idea", meta "Video · V1 clip", tickable | no type chip, meta "Video · clip", tick locked with tooltip "no done status yet" | MISSING-with-reason: Marker model has no type/status; adding fields = project-format change out of slice; honest locked UI | low (accepted) |
| Video Jump in Music | enabled | disabled with tooltip "Switch to Video or Music Video…" | honest limitation | low |
| Footer hint "All notes · filter by track / type / status · Jump seeks playhead" | status bar text | not built | by owner rule "Help text stays out of the way" (2026-11-08) | — (intended) |
| Empty states | not on board | "No track, timeline or clip notes…" / "No notes match these filters. Show all" | added | — |

## UX check
- Duplicate controls: none. One "All notes" tab + one command `notes.allNotes` (registry, Ctrl K, held from automation).
- Priority tier: All notes is Secondary (inside the Notes panel) — correct.
- Labels: clear; tooltips truthful; no note text in command descriptors/undo labels (tested).
- Shared components only (Button, Checkbox, tn-chip); tokens only in allNotes.css (no raw colours/sizes).
- Keyboard/focus: chips are buttons with aria-pressed; tick is the shared checkbox; Jump is a button; list has aria-label.
  Note: the whole title is the checkbox label, so clicking the title ticks it. One undo step, so recoverable — low, but
  worth a look in the harness run.
- 1366x768: chips wrap (`flex-wrap`), titles wrap (`overflow-wrap:anywhere`), meta indents under the title — no clipping
  expected at the docked panel width. **Untested in the app** (harness paused).
- Clip content rule (11): no timeline change in this task; not affected.

## MISSING / not verifiable
- App screenshots in every theme and at 1366x768: not possible while the harness is paused. Must be taken by NOTES-help
  (already a planned follow-up in NOTES-all-view's report) when the harness is back; that run should also confirm the
  low items above (selected-chip fill, title-click toggling).

## Fix task
None queued: no high/medium differences (checkpoint 3 not triggered).

## Manager
Ready for manager SIGNOFF (code-based PASS; app-shot confirmation deferred to NOTES-help).
