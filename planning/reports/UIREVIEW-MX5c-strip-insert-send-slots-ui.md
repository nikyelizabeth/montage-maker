# UIREVIEW — MX5c-strip-insert-send-slots-ui

Agent: claude-opus
Result: done
Verdict: **FAIL (one medium usability finding, no high)**. Fix task queued: planning/queue/MX5c1a-FIX-MX5c-strip-slots-dialog-scroll.md (now planning/queue/3499v03-MX5c1a-FIX-MX5c-strip-slots-dialog-scroll.md).

Re-promotion note (2026-11-13, claude-opus): the runner promoted this review a second time after it was done in fd384e5dd. Nothing was redone and no second fix task was queued; the existing fix task 3499v03 covers the findings.

## What I looked at (Read myself)
- Board: planning/designs/concept/MixerV2.png (Mix view, insert chips, SENDS bars).
- Builder shots: planning/app/shots/mx5c-strip-after-1280x800.png, mx5c-dialog-insert-1280x800.png, mx5c-dialog-insert-1366x768.png, mx5c-dialog-send-1366x768.png.
- My own shots (new check `planning/app/checks/uireview-mx5c.mjs`, desktop mode, 1366x768, fresh isolated profile, build of HEAD c8c7217b6):
  - dialog in every theme: `uireview-mx5c-dialog-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png` (Read: light, hc, hardware, gray; mirage = builder shot)
  - dialog at 125/150 %: `uireview-mx5c-dialog-mirage-{125,150}-1366x768.png` (Read: 150)
  - strip in every theme: `uireview-mx5c-strip-{...}-1366x768.png` (Read: light, hc), strip at 125/150 % (Read: 150)
  - Ctrl K: `uireview-mx5c-ctrlk-mirage-1366x768.png`

Harness output (verbatim excerpts, `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mx5c.mjs`):
- `"focusOnOpen": "▾ Inserts"`
- `"dialog100": { "y": 32, "h": 704, "vh": 768, "close": { "y": 786, "bottom": 819, "visible": false }, "plugins": { "y": 786, ... "visible": false } }`
- `"dialog150": { ... "close": { "y": 1147, ... "visible": false } }` (same at 125)
- `"escape": { "closed": true, "focus": "mixer-chip-open" }`, `"sendEscape": { "closed": true, "focus": "mixer-sendbar" }`
- `"stripBefore"/"stripAfter"/"strip125"/"strip150"`: strip 60/75/90 px wide; chip 14/18/21 px high; send bar 4/5/6 px (hit area enlarged by a pseudo-element per builder)
- `"postLabel": [{ "t": "Post", "pressed": "true", "title": "Post-fader (follows the fader): click for pre-fader" }, { "t": "Remove", "title": "Remove send from Audio 1 to Return 1" }]`
- `"ctrlK": { "items": ["Effects and sends…Edit"], "opened": true, "title": "Effects on Audio 1" }`

## Difference table (board vs app)
| element | board (MixerV2) | app | difference | severity |
|---|---|---|---|---|
| Insert chips | strip-tinted chips (EQ, Comp), "—" for empty rows | "Comp" chip tinted with the track colour, "—" rows; hover tint, focus ring; tooltip "Comp — Edit Comp on Audio 1" | matches; chip focus ring is clipped top/bottom by the 14 px row and reads as "(Comp)" (all themes) | low |
| Empty insert rows | "—" | "—", first one is the add button ("Add an effect to Audio 1") | matches | — |
| SENDS bars | thin bar per send under SENDS | one accent bar per send under the SENDS row label | matches | — |
| Strip width / fader row | fixed | 60 px, fader row unchanged before/after (builder evidence + my stripBefore/After: 60 = 60) | matches | — |
| Insert editor surface | not on board | "Effects on <track>" modal (shared Dialog M) with Inserts + Sends sections | Flexible deviation, recorded in DESIGN-DECISIONS (MX5c) | ok |
| Dialog footer (Plugins…, Close) | — | below the visible area whenever an insert editor is open: the whole dialog scrolls instead of its body (1366x768: footer y 786 > 768; also at 125/150 %) | footer actions and the bottom of the Sends section are off-screen until the user scrolls; the send row is shown cut in half at the bottom edge | **medium** |
| Refusal line (`strip-slots-refused`) | — | rendered after the Sends section, so with an editor open a refusal (e.g. send on a locked strip) appears off-screen | user can miss why an action did nothing | **medium** (same fix) |
| Initial focus | — | lands on the "Inserts" section toggle, drawn with a large accent ring that reads as a selected state (every theme, every scale) | focus should land on the opened insert (chip) or "+ Insert" (empty row); send-bar path already focuses the slider correctly | low |
| GR / WIDTH / PHASE rows | on board | not built | MISSING by scope (MX5a / MX5b) — not a failure | — |
| Post/Pre toggle | — | "Post" with accent tint (aria-pressed=true) next to a plain "Remove" | look-alike buttons, but the tooltip explains and the state tint differs | low |

## Themes and scales
- All 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast): dialog text, knobs, curve, segmented controls, chips and send bar readable; focus rings visible; no invisible or clipped controls apart from the low chip-ring clip. High contrast draws outlines on every control as expected.
- 125 % and 150 %: dialog stays inside the window (top 20–24 px), body scroll works; same footer-off-screen finding. Strip chip/send bar scale with the strip; the strip keeps its layout. (150 % wraps the transport bar counter — pre-existing, not MX5c.)

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | result |
|---|---|
| duplicate controls | none: send rows were moved (not copied) out of the ⋯ routing popover, which now has one "Sends…" button |
| one command, several access points | `music.editEffects` "Effects and sends…" in Ctrl K (verified), chips, send bars, Sends caption, routing popover — all open the same dialog |
| priority tier | chips/bars Primary on the strip, editing Secondary in the dialog: correct |
| labels/tooltips | chip, add row and send bar have tooltips / aria-labels; Post/Pre tooltip explains the toggle |
| keyboard/focus | Escape closes and returns focus to the chip or send bar (verified); initial focus target low finding above |
| small window (1366x768) | usable, but footer off-screen (medium above) |
| honest UI | GR meter shows "–" (no data path yet), no fake values |
| menu row / naming / AI button | menu row File Edit View Media AI Tools Window Help present; "Music Video" naming; AI button present at 1366 |

## Decisions (Codex decision)
- No new review file MX5c1b: owner rule 2026-11-13 03:33 allows a second review round only for blocking/major defects and makes Size small UI fixes self-review (desktop shots + fidelity table in their own report). The only finding is medium, so the fix task carries the self-review instead. The review-loop cap (one UIREVIEW + one fix round) would also have moved MX5c1b to queue-hold.
- The new check script `planning/app/checks/uireview-mx5c.mjs` is outside this task's Owns line; the builder's script has no theme/scale mode and the template says to take missing shots. It is tagged `// check: oneoff`.

## Not signed off here
The manager writes the SIGNOFF line in planning/reports/fidelity/SIGNOFF.md.
