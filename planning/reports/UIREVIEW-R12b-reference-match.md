# UIREVIEW-R12b-reference-match — independent review of the Reference match box

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 1 medium, 3 low)

## Journey status
Music Studio mix/master journey, stage "compare with a reference and apply suggested master moves": still WORKS end to end
(measure both files, compare, moves, Preview = one undo step, Undo match and Ctrl Z restore the master exactly, live capture
counts readings). The stage is **visually regressed** since the builder's run: the box is squeezed into half the Tools column.

## Evidence (real runs this session)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reference-match.mjs <size>`:
- 1366x768: 19 PASS, **1 FAIL**: `panel inside the window width in every theme {"mirage":{"w":191,"h":831,...,"inWindow":true}, ... (all 7 themes w 191)}` → `FAILED 1366x768`
- 1440x900: same 19 PASS, same 1 FAIL (w 191 in all 7 themes) → `FAILED 1440x900`
- All behaviour checks pass at both sizes: R1 table `{"head":["Measure","Reference vs mix"],"weight":"400","align":"left"}`, R2 moves
  one line + tip, Preview → master `{"gain":4,"inserts":["refmatch-eq","refmatch-width"]}`, Undo match / Ctrl Z → `{"gain":0,"inserts":[]}`,
  capture `Stop capture (2 readings)`.
- Builder-time result for comparison (`git show acb593b67:planning/app/shots/reference-match-1366x768.json`): panel `w 404, h 695`,
  move rows `h 24`. Now: panel `w 191, h 831`, move rows `h 36` (wrapped to two lines).

Shots Read: reference-match-light-1366x768, reference-match-mirage-1440x900, reference-match-gray-1440x900,
reference-match-top-hc-1366x768, reference-match-capture-pink-1440x900 (the other themes report identical geometry).

## Root cause
Lane B commit 9002c807b (POLISH-MX2i-monitor-leftovers, "Speakers 2-col") changed the shared box rule
`src/renderer/src/styles.css:877` `.monitor-speakers, .monitor-cue { flex: 1 1 140px; ... }` so Speakers + Cue sit side by side in
Monitoring. Every Mastering box (Reference A/B, Reference match, ...) reuses `.monitor-speakers` inside the same `.mixer-monitor`
flex container, so Mastering boxes are now laid out two per row too: Reference match sits right of Reference A/B at ~191 px, and
when A/B ends the left half of the column is empty while Reference match continues in a narrow strip. The box's min-content
(SegmentedControl, profile lines) is wider than 191 px, so it overflows under the scroll bar and gets clipped.

## Difference table (no board exists: expectation = docs/spec/ux-guidelines.md + the rest of the Mastering panel)
| # | element | expectation | app | severity | fixed / reason |
|---|---|---|---|---|---|
| D1 | box width / layout | full Tools-column width like at build time (404 px), one box per row in Mastering | 191 px, second column beside Reference A/B; empty left half below A/B (all themes, both sizes) | **high** | fix task 3713a1a |
| D2 | Strength segmented control | Gentle / Normal / Full all visible | "Full" cut off at the right edge (1366 + 1440) | high (part of D1) | fix task 3713a1a |
| D3 | Reference profile line | readable, wraps like the Mix line | "Reference: reference.wav · 6 s · -1…" clipped at the right edge (capture-pink-1440) | medium (part of D1) | fix task 3713a1a |
| D4 | move rows | one short line + "i" per row (R2) | each label wraps to 2 lines (h 36 vs 24) because of D1 | medium (part of D1) | fix task 3713a1a |
| D5 | comparison table evidence | a shot showing the table | no shot frames the table (main shots scroll to the moves, top shots stop above it); DOM check R1 passes | low | fix task adds a table shot |
| D6 | harness | width check catches regressions | threshold `w > 200` let a 404→191 halving through only by 9 px | low | fix task raises it |
| D7 | Tools header | — | "Tools: recorder, monitoring, …" wraps to 2 lines; mixer strip "WIDTH" label clipped ("WIDTI—") | low, outside this box | not this task (mixer strip owners) |

## Usability verdict (checkpoint 2)
- **Comparison table alignment:** PASS. Header row, row headings left-aligned and regular weight (harness R1, same look as the
  snapshot Compare table `mixsnap-diff`). The earlier "centred bold" finding was fixed in acb593b67.
- **Move detail text:** PASS. One short line per move, explanation behind a per-row InfoTip (harness R2: `tip: true`), as the
  help-text-out-of-the-way rule asks. (At the current width each line wraps: D4, fixed with D1.)
- **Capture flow discoverability:** PASS (low note). The label says "Capture mix while playing", the tooltip explains it, the button
  turns into "Stop capture (n readings)" and the count only rises while the transport plays; stopping with too few readings shows
  "Not enough of the mix was heard: play at least a few seconds while capturing." Optional polish (not queued): a short status
  line "Press Play to capture" while the count stays at 0.
- **Ctrl K "Reference match" command:** NOT wanted now. The box is reached through the existing `music.masteringPanel` command
  (manager decision: no new command id); a second command opening the same panel would duplicate a registry entry for a rare
  action (Rare/Advanced tier). Revisit only if Ctrl K search gains keyword aliases.
- Reference A/B (playback dark) sits next to Reference match, which loads its own file: two "reference" ideas side by side. Acceptable
  while A/B audition of the chosen file stays dark (manager decision); note for the A/B task.

## Fix task (review-loop cap)
A combined review + fix round already happened for this box (UIREVIEW-R12b-combined-1 → FIX-R12b-combined cp4). D1 is a NEW
regression from a later lane B commit, not a repeat finding, so ONE fix task is queued: `planning/queue/3713a1a-FIX-R12b-reference-match-width.md`.
Per the review-loop cap no further UIREVIEW is queued; the fix self-checks with the harness + Read shots.

## Manager: delete
none

## Commits
- this commit: report + fix task file + task status.
