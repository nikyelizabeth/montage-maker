# UIREVIEW-R12b-formats: Music "Mix as audio file" › Advanced › Metadata group

Agent: claude-opus | Result: done | Release 1.6.12 | Lane A | Independent reviewer (I did not build this screen)

## Verdict: FAIL (1 high, 2 medium, 3 low)

Journey status: the "Mix as audio file" stage still works end to end. A real FLAC render with all eight tags finished in-app, and ffprobe read every tag back. The failure is about usability, not data: an invalid Year, Track number or ISRC makes Render do nothing you can see.

Target: there is no board for this dialog's Advanced audio groups. I judged it against docs/spec/ux-guidelines.md, the Audio and Range groups of the same dialog, and the export-window family (Normal/Advanced switch, header "?", pinned footer).

## Evidence (I read every image myself)
- Builder shots, 1366x768: `planning/app/shots/r12b-formats-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`.
- New review shots (I extended `planning/app/checks/r12b-formats.mjs` with an invalid-year step):
  - `planning/app/shots/r12b-formats-invalid-year-mirage-1366x768.png`: the view straight after pressing Render with Year = "26".
  - `planning/app/shots/r12b-formats-invalid-year-scrolled-mirage-1366x768.png`: the same state, scrolled down to the error.
- Harness run: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-formats.mjs` gave `passAll: true` (typed, labels, themeShots, jobDone, flac, tagsInFile). It also measured:
  `"invalidYear": { "error": "The year must be four digits.", "errTop": 650, "errBottom": 667, "viewTop": 132, "viewBottom": 642, "visible": false, "yearAriaInvalid": null, "yearInputMode": null }`
- Code I read: `RenderMixDialog.tsx` lines 39-48 (TAG_FIELDS) and 247-278 (Metadata section and error). The error uses `.transport-error`, which is `color: var(--muted); font-size: var(--font-sm)` (styles.css:743). The shared `TextField` (`src/renderer/src/ui/Fields.tsx:34`) already has an `error` prop that sets `is-error`, `aria-invalid` and `aria-describedby`. The dialog does not use it. `.render-mix-row` (styles.css:8485) is an existing flex row in this same dialog.

## Table 1: visual and owner-rule differences
| element | expected | app | difference | severity |
|---|---|---|---|---|
| Invalid Year/Track/ISRC after Render | the error is visible next to the field, or at least in view, and styled as an error | the error is added below the Comment field, outside the scroll view (top 650 > view bottom 642). After Render nothing visibly changes (invalid-year shot). | silent failure: the user does not know why Render did nothing | **high** |
| Error styling | a danger/error token, like other field errors (`TextField error` → `.ui-input.is-error`) | `.transport-error` uses the muted colour and small type. Even when scrolled into view it looks like a hint line ("The year must be four digits." in grey, scrolled shot) | an error does not look like an error; it also breaks the "no hint lines" look | **medium** |
| Field error semantics (a11y) | `aria-invalid` + `aria-describedby` on the bad field (the shared TextField gives both) | `yearAriaInvalid: null`; the message is only a `role="alert"` at the bottom | a screen reader hears the alert but focus is not taken to the bad field | medium (part of the high fix) |
| Short fields full width | Year (4), Track (3) and ISRC (15 chars) sized to their content | all eight fields span the full 850 px width | wasted space; the Metadata group alone fills the scroll view at 1366x768 | **medium** (see Table 2) |
| Label consistency | every optional field is labelled the same way | only "Title tag (optional)" says optional; the seven new fields don't, though all are optional | inconsistent | low |
| Year/Track keyboard | numeric fields hint a numeric keypad (`inputMode="numeric"`) | `yearInputMode: null` | minor (desktop) | low |
| Menu row, header "?", footer | menu row present; Normal/Advanced switch + "?" in header; footer pinned | present in all 7 shots; footer "FLAC 16-bit · whole song" and both buttons visible at 1366x768 | none | — |
| Tokens/typography | shared TextField, group heading caps like AUDIO/RANGE | same TextField and same METADATA heading style as the other groups | none | — |
| Help behind "?" | per-format tag support behind a popover, no hint lines | in the Audio "?" popover (code line 164); no hint lines in the group | none | — |
| All 7 themes | readable labels and values, visible field edges, visible focus/scrollbar | Light, Gray, Pink and HC are clearly distinct and readable. In HC the field borders are white (good). Mirage, Studio and Hardware look almost the same: those skins only change surface tokens slightly (styles.css:92-106), so this is expected, not a defect. In the dark skins the field fill is only slightly darker than the dialog, but that is the shared `.ui-input` look in every group. | none from this task | low (note only) |

## Table 2: UX check (owner philosophy)
| question | finding | recommendation | severity |
|---|---|---|---|
| Eight stacked full-width fields vs a compact grid | 8 × ~56 px ≈ 450 px. At 1366x768 the scroll view is 510 px, so the group needs a whole screen. | Put Year + Track number + ISRC on one `.render-mix-row` (existing dialog pattern, no new grid) and Artist + Album on another. Genre, Title and Comment stay full width. That is about 2 rows shorter. | medium |
| Short fields drawn full width | Year and Track are 4 and 3 characters in an 850 px box | handled by the row above (`.render-mix-row > .ui-textfield { flex: 1 }` shares the width, which is fine) | medium (same item) |
| Invalid Year/Track/ISRC reported clearly | No (high, Table 1). `src/shared/audioRender.ts` already has per-tag messages (lines 91-93: "The year must be four digits.", "The track number must be 1 to 999.", "The ISRC must be 12 characters, like GB-ABC-26-00001."). | Validate on blur/change with the same shared message function and pass it to `TextField error=…` (inline, aria-invalid). On Render, if a field is invalid, focus and scroll to the first invalid field. Keep the general `render-error` for engine errors, but move it into view (scrollIntoView) and give it the error token style. | high |
| Priority tier | Advanced only; the Normal view never shows Metadata (builder report, code `view === 'advanced'`) | correct: tags are Advanced tier; goals never set them | ok |
| Keyboard/focus order | inputs follow DOM order Title → Artist → Album → Year → Track → Genre → ISRC → Comment, with no tabIndex overrides | ok. If fields move into rows, keep the reading order left-to-right, top-to-bottom. | ok |
| 1366x768 usability | the body scrolls (content 1077 px in a 768 px window), and the footer and Render button stay pinned in every shot | ok, apart from the error being outside the scroll view | ok |
| All 7 themes readable | yes (Table 1) | none | ok |

Not shot (judged from code, not needed for the verdict): 1440x900 and 125/150% scale. At those sizes the field layout is the same flex column, and the off-screen error problem only gets worse at higher scale.

## Decision
Because of the high and medium differences, I queued ONE fix task: `planning/queue/3711d1a-FIX-R12b-formats-review.md`. Review-loop cap: no second UIREVIEW after the fix; the fix task does its own self-check with shots, and minor polish goes to queue-hold.

## Deviation
- I edited `planning/app/checks/r12b-formats.mjs` (an invalid-year step plus two shots), which is outside the literal Owns. The task Goal explicitly allows extending this check for missing shots. No product code was changed.
