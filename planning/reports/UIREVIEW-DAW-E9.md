# UIREVIEW-DAW-E9 — Music Studio › Clip › Stretch & pitch (independent UI review)

Agent: claude-opus · Date: 2026-11-12 · Result: done · **Verdict: FAIL** (4 medium, 5 low, 0 high/critical)

## Journey status
Music Studio audio-clip editing journey (select clip → Clip tab → Stretch → Apply → plays stretched; Undo one step) **works** end to end — re-verified by me. The failures are discoverability / reachability / evidence, not function.

## Evidence I used (read myself)
- Re-ran `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (1366x768, Mirage, fresh isolated profile). Real output: `"lengthBefore": "Length 2 s"`, `"qualityOptions": ["Draft · Low CPU","Normal · Medium CPU","High · High CPU"]`, `"applyEnabled": true`, `"summary": "Stretched 2.000 s → 4.000 s (192000 samples)."`, `"lengthAfter": "Length 4 s"`, job `"Stretch clip"` `"done"`, `"inView": true`, `"lengthAfterUndo": "Length 2 s"`, `"pass": true`. Re-shot planning/app/shots/daw-e9-stretch.png (read).
- docs/help/music/images/clip-stretch.png (read), planning/designs/concept/MainV3.png (read; lower panel + arrange styling reference), docs/help/music/time-stretch.md, ClipStretchControls.tsx, MusicInspector.tsx `ClipBody` (lines 131-167), planning/reports/DAW-E9.md.
- **Not available:** 1440x900 shot and the other 6 themes. The check has no theme switch, and the `E9_SIZE=1440x900 ...` command form is refused in this unattended session (env-prefixed command). Missing all-themes evidence is itself finding M4; the fix task adds a theme/size loop to the check.

## Difference / usability table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Reachability at 1366x768 | Stretch value + Apply visible together without hunting (task UX check; lower panel is short) | Lower panel content area is ~140 px tall; Stretch & pitch is the LAST block of `ClipBody`, after 5 NumberFields, Split/Duplicate, envelope row and Reverse/Consolidate/Bounce. In the shot, scrolled to the summary, the **Stretch field is off-screen** and the Pitch label is cut in half at the top edge ("Pitch (semitones)" clipped). Editing Stretch then pressing Apply needs scrolling back and forth inside a 140 px pane. | Primary action of the section not reachable with its main input | medium |
| M2 | Section identity / labels | A titled group ("Stretch & pitch") like other inspector groups; button labels say what they act on | No heading: Stretch/Pitch/Quality fields run straight on from the derived-audio buttons, so nothing tells the user this block is one feature; **"Reset"** sits alone and reads as "reset the clip" (start/gain/fades) — it only removes the stretch | Unclear grouping + ambiguous look-alike button | medium |
| M3 | Help image | Shows the controls the page describes (Stretch, Pitch, Quality, Apply, Reset, summary) | docs/help/music/images/clip-stretch.png is the same scrolled shot: Stretch field missing, Pitch label clipped, so the alt text "Clip section with Stretch, Pitch, …" is not true of the image | Help image not truthful (HD-1/2) | medium |
| M4 | All-themes + size evidence | 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) + 1440x900 shots (owner all-themes rule 2026-11-09) | Mirage 1366x768 only; check script cannot switch theme | Required evidence missing; disabled "Apply stretch" contrast in Light/HC unverified | medium |
| L1 | Field layout | One label style within the Clip section | Old Clip fields use local `NumberField` (side label); stretch uses shared `TextField`/`Select` (stacked label) | Mixed layouts in one section (builder note). Shared components are correct; long-term the Clip fields above should migrate — not in this fix round | low |
| L2 | Quality select width | Width proportionate to content, like neighbouring fields | Select stretches ~880 px across the panel while number inputs are ~64 px | Unbalanced; adds visual weight to the least-used control | low |
| L3 | Error text | Danger/error tone for `role="alert"` | `insp-clip-stretch-problem` uses `className="muted"` (same as existing derive-problem) | Error may read as a hint | low |
| L4 | Registry / Ctrl K | Command reachable from Ctrl K / menu | None yet | Known, queued in 3580b | low (tracked) |
| L5 | Warp markers | Edit UI | Only a count line | Known, queued in 3580b | low (tracked) |

Checked and OK: a11y names (shared fields carry labels, Select has label "Quality", summary/busy use `role="status"`); Apply disabled until a valid change, range errors inline (`0.25 to 4`, `−24 to +24`); busy line points to Jobs for Cancel; summary text is concrete; clip renamed "Stretched tone2s.wav" in the arrangement; no duplicate control for the same command; tooltips carry the long explanations (help-text rule kept); one undo step; MainV3 styling (dark panel, pink accent tab underline, Button style) matches the existing lower panel. Menu row, brand mark, taskbar-safe layout unchanged.

## Standing owner rules checked
All-themes gate (M4), help truthful (M3), help text out of the way (OK: no paragraphs, only tooltips + short summary), shared components (OK; L1 noted), Ctrl K registration (L4, tracked), review-loop cap (one fix round: 35801a then 35801b).

## Follow-ups
- planning/queue/35801a-FIX-DAW-E9-review.md (M1–M4, L2, L3), then 35801b-UIREVIEW-DAW-E9-fix.md (written by the fix task; last review round).
- L1, L4, L5 stay with 3580b / later polish.

## Commits
- this report + fix task (see CODEX-LOG line).
