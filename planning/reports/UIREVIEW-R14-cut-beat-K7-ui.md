# UIREVIEW-R14-cut-beat-K7-ui
Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 2 medium, 5 low). Fix task queued: planning/queue/0200a5b1a-FIX-R14-cut-beat-K7-ui-review.md (no second UIREVIEW, review-loop cap).

Screen: Music Video studio, assists bar "Cut to beat" button, its dialog (Snap to / Move / At most / Scenes / Cancel / Cut to beat), Edit > Trim entry, Ctrl K row, the note after applying, the disabled state.
Target: no board. Judged against docs/spec/ux-guidelines.md (Dialogs, Tooltips, Undo), neighbouring Edit dialogs (Crossfade…, Fit to length…, Strip silence…), "help text stays out of the way", the 1366x768 assists bar, patent checklist E.

## Evidence (all Read by the reviewer)
Run: `npm run build` (ok), then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-cut-beat-k7-ui.mjs` with review-only additions (focus probe, bar geometry, dialog in 7 themes, note shot, no-song shot). Result: `"pass": true`, 7/7 builder checks PASS (1a, 0, 1b, shot, 3, 4, 2). The first run's added no-song step threw inside the open helper (the project opens on the "No music yet" screen, which the helper does not recognise); made non-fatal and re-run.

Shots (planning/app/shots/):
- r14-cut-beat-k7-ui-popover-mirage-1366x768.png (builder; = docs/help/music-video/images/cut-to-beat-dialog.png)
- r14-cut-beat-k7-ui-review-dialog-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png
- r14-cut-beat-k7-ui-review-note-mirage-1366x768.png (bar after Apply)
- r14-cut-beat-k7-ui-review-disabled-mirage-1366x768.png (project with no song)

Harness measurements (verbatim excerpts):
- Focus on open: `{"active":"mv-cutbeat-step","order":["mv-cutbeat-step","mv-cutbeat-strength","mv-cutbeat-tolerance","mv-cutbeat-scope","mv-cutbeat-cancel","mv-cutbeat-apply","Close"],"role":"dialog","modal":"true"}`
- Bar before apply: slot `sw 1021 / cw 1021` (fits); `"Coverage" sw 56 cw 53`; `"Cut to beat" l 798 r 858 sw 63 cw 57`.
- Bar after apply: slot `sw 1121 / cw 1074` (overflows 47 px); `"Cut to beat" sw 59 cw 51`; note `"Cut to beat: Moved 3, already on the beat 0, out of tolerance 0, refused 0"` in a 151 px box.
- No song: `{"button":false,"bar":false}` (studio shows "No music yet").
- Ctrl K: `"Cut to beatTools"` listed; after Apply the redo row reads `"Redo Cut to beatEdit"` (verb-based undo label).

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Note after Apply (assists bar, 1366x768) | One readable status line (ux-guidelines Notifications/Accessibility: explicit status), not pushing other controls | "Cut to beat: Moved 3, already on the beat 0, out of tolerance 0, refused 0" wraps to 3 lines in the one-line mixer summary strip, clipped top and bottom (unreadable in the shot); the strip overflows 47 px, the mixer summary is squeezed and "Slip / Shuffle" wraps to two lines | Result feedback is unreadable at the target size and disturbs neighbours | **medium** |
| 2 | "Cut to beat" button in the bar | Label fits its button with the same spacing as Energy / Cuts / Hits | Text 63 px in a 57 px box (59/51 after Apply): reads as "…0 gapsCut to beat Hits", no visible gap to the summary text or to Hits | The new button makes the crowded bar worse: its label overflows into neighbours | **medium** |
| 3 | Edit > Trim and Ctrl K label | Commands that open a dialog end with "…" (neighbours: Crossfade…, Fit to length…, Strip silence…) | "Cut to beat" (no ellipsis) although it opens a dialog | Inconsistent with neighbouring Edit commands | low |
| 4 | Command description (src/shared/commands.ts `combined.cutToBeat`) | Accurate | "…with the strength and tolerance chosen in the assists bar…" — they are chosen in the dialog | Stale text (tooltip/search detail) | low |
| 5 | "Move" field | Label says what it changes | "Move: On the beat / Halfway / A quarter" — "Move" alone does not say it is how far each cut moves toward the beat | Label clarity | low |
| 6 | Disabled state (no tempo map) | Disabled control states why (ux-guidelines Inspector/Context menus: disabled reason) | Not reachable in practice: a project without a song opens the "No music yet" screen and the bar is not mounted; if a song has an unusable tempo map, the disabled button's tooltip still says "Move the cuts you already have onto the song beats" without the reason. Ctrl K path does show "No beats to cut to: the song has no tempo map yet." | Disabled tooltip lacks the reason | low |
| 7 | Dialog field rhythm | Groups clearly separated | Label-to-select ≈4 px, select-to-next-label ≈10 px; readable, consistent with the shared Select in other S dialogs | Cosmetic only | low |

## UX table
| Check | Result | Notes |
|---|---|---|
| Discoverability | pass | Bar button (secondary tier, commandOrganisation `combined: 'secondary'`), Edit > Trim, Ctrl K ("Cut to beat · Tools") and a help article row. Context menu not done (builder's stated deviation; cp2-5 follow-up). |
| Label clarity | partial | Title, Snap to, At most, Scenes clear; "Move" weak (#5); result note uses jargon "refused 0" and lists zero counts (#1). |
| Priority tier | pass | Secondary action in the assists bar next to Cuts/Hits/Takes; not prominent, not buried. One command id across all entries. |
| Focus order | pass | Opens on Snap to; order Snap to → Move → At most → Scenes → Cancel → Cut to beat → Close; `role=dialog`, `aria-modal=true`; explicit primary action. Focus return to the bar button not measured. |
| One undo | pass | Harness 4: one Ctrl+Z restores 2.7/6.2/9.1 exactly; redo row "Redo Cut to beat". |
| Help text out of the way | pass | No hint paragraph in the dialog; purpose in tooltips + help page. |
| Every theme readable | pass | Dialog Read in Mirage, Studio, Hardware, Light, Gray, Pink, HC at 1366x768: text, selects, focus ring (pink outline on Snap to), Cancel/primary buttons all readable; HC shows white outlines. Scales 125/150/200 % not shot (single DPR run) — the fix task re-shoots 150 %. |
| Patent checklist E | pass | Only moves cuts the user already has onto tempo-map beats (cutToBeatRun.ts: `trim.cutToBeat` with the user's step/strength/tolerance/scope); no scoring, ranking or selection of footage. |
| Small window 1366x768 | fail | #1 and #2. |

## Not failures
- Bar crowding before this change (Coverage 56/53, Shuffle overlap) is pre-existing; the fix task only must not make it worse and should give the flexible summary text the shrink instead of the buttons.

## Manager: delete
none

## Files
- planning/reports/UIREVIEW-R14-cut-beat-K7-ui.md (this)
- planning/app/checks/r14-cut-beat-k7-ui.mjs (review-only shots/probes added; builder checks unchanged)
- planning/app/shots/r14-cut-beat-k7-ui-review-*.png (9 new shots), r14-cut-beat-k7-ui-popover-mirage-1366x768.png re-shot
- planning/queue/0200a5b1a-FIX-R14-cut-beat-K7-ui-review.md
