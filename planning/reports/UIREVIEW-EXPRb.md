# UIREVIEW-EXPRb
Agent: Claude
Result: done
Verdict: FAIL (1 medium, 3 low; fix task queued)

Scope: ExpressionsSection in the Music Video Modulation dialog. No mockup board exists; judged against docs/spec/ux-guidelines.md, shared components and the Modulate picture section above it.
Evidence read: planning/app/shots/expr-valid-1366x768.png, expr-error-1366x768.png (both Mirage, 1366x768, 100%) and src/renderer/src/components/expressions/ExpressionsSection.tsx.
Harness paused (planning/NO-APP-HARNESS): no new shots. Other themes, 125/150/200% scales and keyboard walks were NOT shot or verified. They are "untested", not passed. The verdict rests on the two existing shots plus code review.

| element | expectation | app | difference | severity |
|---|---|---|---|---|
| Expression field draft | Field shows the stored expression after Undo/Redo or a Ctrl K expr.enable/disable | `Row` keeps `useState(b.source)` and the row key is `b.id` only, so the draft never re-syncs when `b.source` changes outside the field (Undo of "Edit expression"). Field then shows the undone text while the project holds the old one; blur sees `draft !== b.source` and re-commits the stale text | Undo looks like it did nothing and is silently reverted on blur | medium |
| Row alignment with an error line | On / Remove stay aligned with the input | error shot: input y~580, error text below, On switch y~600 and Remove y~597 are centred on the input+error block, so they drift ~10 px lower than in the valid shot (On y~590). Controls jump when the error appears | layout shift on typing | low |
| On switch vs Ctrl K expr.enable/disable | Two access points to one registry command are fine; no duplicate controls | row switch toggles one binding, Ctrl K toggles all (held commands). Acceptable | none | none |
| Tier | Advanced, discoverable | sits at the bottom of the Modulation dialog behind the "?" popover; OK | none | none |
| Error text | Inline, readable | "Unexpected end of expression" in red under the field, red border; readable on Mirage. Other themes unverified | other themes untested | low |
| Empty expression | Clear behaviour | neutral Notice "An empty expression plays the setting's own value." appears; OK | none | none |
| Escape / Enter / blur | Enter and blur commit, Escape reverts | implemented in code (Escape resets draft, Enter commits) | not exercised by a shot | none |
| "?" help | Short, behind a popover | popover text is a dense single paragraph listing every function; acceptable but long | minor: could be a short list | low |
| 1366x768 | Dialog fits | dialog fits the viewport, add line visible in both shots | none | none |
| Wording | Never "After Effects" | no occurrence in the component or shots | none | none |
| Section visual consistency | Matches Modulate picture block above | heading, "Add ... to" line and selects reuse `mod-picture` / `mod-add`; the "?" is a larger box than the heading text | minor | low |

## Follow-up
- Fix task: planning/queue/EXPRb1a-FIX-EXPRb-review.md (draft re-sync after Undo; keep On/Remove top-aligned when the error line shows).
- Low items (help list format, "?" button size, other themes/scales shots when the harness is back) go to queue-hold polish per the review-loop cap. Not queued.
- Needs the harness later: shoot all themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 100/150% for the Expressions section.
