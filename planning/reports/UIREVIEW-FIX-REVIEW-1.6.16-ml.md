# UIREVIEW-FIX-REVIEW-1.6.16-ml

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 1 medium, 7 low). One fix task queued: `planning/queue/0200z1m1a-FIX-REVIEW-1.6.16-ml-uireview.md` (no further review: cap).

Independent review of FIX-REVIEW-1.6.16-ml's visible changes: (1) Export window > Advanced > Review copy > Watermark image picker + watermark in the Preview; (2) Music analysis panel tempo controls after hand-edited beats, and Analyse for an older analysis. No board: judged against the existing Export window / Music analysis panel look, docs/spec/ux-guidelines.md, shared components, and the help pages docs/help/video/review-copy-burn-in.md and docs/help/music/detect-tempo-key-chords.md.

## Shots read (checkpoint 1)
| Shot | What it shows |
|---|---|
| planning/app/shots/fix1616-wm-picker-mirage-1366x768.png | Export video, Advanced, Review copy. Burn-in on; Timecode Off; Clip / file name + Scene name checkboxes; Free text; Info position Top left; Watermark: Text field, **Image** row "wm-magenta.png" + **Choose…** + **Clear** (no typed path field); Position Top left, Size 0.12, Opacity 0.35. "Suggested name includes 'Review copy'". |
| planning/app/shots/fix1616-wm-preview-mirage-1366x768.png | Video studio step 4 Preview, 16:9 monitor: a translucent magenta square in the top-left corner (the watermark image), rest of the frame unchanged. |
| planning/app/shots/uireview1616-tempo-lock-mirage-1366x768.png (new, this review) | Music Studio, Sampler More popover, Tempo, key and chords after one beat added by hand: Analyse disabled, Reset to detected enabled, inline reason in error colour (after Enter in the tempo field), Halve / Double / Set tempo disabled, Tempo (BPM) field "90" still editable, beat row "corrected" chip, beat strip. |
| planning/app/shots/uireview1616-tempo-lock-light-1366x768.png (new) | Same state, Light: reason dark red, disabled buttons grey, readable. |
| planning/app/shots/uireview1616-tempo-lock-hc-1366x768.png (new) | Same state, High contrast: black panels, reason salmon on black, disabled buttons readable, focus ring on the tempo field visible. |

Evidence commands (real output):
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview1616-tempo-lock.mjs <mirage|light|hc> 1366x768` → **4/4 passed** in each theme: detected state has Halve/Double enabled with no lock title; after a hand beat edit Halve / Double / Set tempo are `disabled` with title "Beats were edited by hand, so they set the tempo. Reset to detected (or undo the beat edits) to change the tempo."; Analyse stays disabled ("Already analysed — Reset to detected undoes your changes"), Reset enabled; Enter in the tempo field shows that reason and leaves the tempo at 120.03 BPM.
- `node --import ./test/ts-hooks.mjs --test test/fitToLengthBound.test.ts` → tests 6, pass 6, fail 0 (incl. "M2: a v1 detection without onsets / bar starts is outdated (Analyse again); a current one is not", "M3: after a beat move, Halve is refused with the reason").
- Not shot: Analyse enabled for an analysis by an older version. No in-app way to create a v1 analysis without writing stored analysis data; covered by the M2 unit test above and the code (MusicAnalysisPanel.tsx:143, enabled when `music.outdated`, title "Analysed by an older version: Analyse again to find bar starts and onsets (your changes are kept)").

## Differences (checkpoint 2)
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Watermark Image row | Picture chosen only via Choose… (system dialog); file name shown; Clear removes it (help page) | File name "wm-magenta.png", Choose…, Clear; no typed path input (check: `typed: false`); "None" + no Clear when empty (code) | none | — |
| 2 | Watermark in Preview | Image in the chosen corner at size/opacity, in the preview and file | Magenta square in the top-left of the monitor, translucent | none | — |
| 3 | Watermark Size / Opacity | Shared field components, consistent display units (ux-guidelines §66 "Display units … consistently"; owner rule: no raw one-off controls) | Raw `<input type="number">` with 0–1 fractions ("0.12", "0.35"), no unit or %; clearing Opacity stores 0 (`Number('')`) so the watermark silently disappears; out-of-range typing (e.g. "35" meaning 35 %) is not clamped/flagged in the UI | Unclear units, raw controls, silent invisible-watermark state | **medium** |
| 4 | Clip / file name + Scene name checkboxes | Spaced like other checkbox rows | "Clip / file name" label runs straight into the Scene name checkbox (no gap) | Cramped row | low |
| 5 | Review copy label column | Labels aligned, one line at 1366x768 | "Free text" and "Info position" wrap to two lines; field left edges differ (Timecode / Free text / Info position / Text start at different x) | Ragged label column | low |
| 6 | Halve / Double / Set tempo after hand-edited beats | Disabled with a reason | Disabled, reason as title in all 3 themes | none | — |
| 7 | Analyse for an older analysis | Enabled with a reason | Code + unit test (not shot, see above) | none (evidence by test) | — |

## UX findings
| # | Finding | Where | Severity |
|---|---|---|---|
| U1 | Size/Opacity units unclear and Opacity can become 0 by clearing the field (see #3): dishonest "watermark on" with nothing visible | Export > Review copy | medium (same as #3) |
| U2 | Lock reason lives only in the `title` of disabled buttons: disabled buttons are not focusable, so keyboard/screen-reader users only meet it after pressing Enter in the tempo field. The tempo chip keeps showing "74 %" instead of saying the tempo now follows the hand-edited beats | Music analysis panel, tempo row | low |
| U3 | Tempo (BPM) field stays editable while Set tempo is locked; Enter then shows the reason inline (honest, but the field invites an edit that cannot apply) | Music analysis panel | low |
| U4 | "Choose…" button's accessible name has no context (only a title); a screen reader hears "Choose…" | Export > Watermark Image | low |
| U5 | "Detect tempo" and "Tempo" are two labels side by side on one row (pre-existing) | Music analysis panel | low |
| U6 | 1366x768: the Sampler More popover has a horizontal scrollbar, "Zones: each plays its sa…" is clipped, and a hover tooltip ("Drag onto a sampler…") covers Import patch buttons in the shot (pre-existing; same 1366x768 popover note already held from UIREVIEW-CE-waveform-meters) | Music Studio More popover | low |
| — | No duplicate controls, no look-alike buttons with different behaviour; priority tier fine (watermark is Advanced > Review copy, tempo correction is Secondary in the analysis panel); Light and High contrast readable; focus ring visible on the tempo field (HC shot) | | — |

## Follow-up
- Queued `planning/queue/0200z1m1a-FIX-REVIEW-1.6.16-ml-uireview.md`: #3/U1 (medium) plus lows #4, #5, U2, U3, U4. U5/U6 are pre-existing and left to the held 1366x768 polish.
- New check script (review evidence only): planning/app/checks/uireview1616-tempo-lock.mjs.
- No product code changed.
