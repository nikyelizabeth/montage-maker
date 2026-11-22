## STATE (updated 2026-11-22 by claude-opus)
Last commit: see Output (FIX-R12b-reference-match-width commit)
Done: 1, 2, 3, 4
Next action: none (task done); follow-ups listed in planning/reports/FIX-R12b-reference-match-width.md
Failing: none in scope (r12b-monitor-speakers.mjs overflow FAIL is the Monitoring layout, out of scope, see report)
Files in progress (uncommitted): none

# Task
Status: done
Output: commit with subject "FIX-R12b-reference-match-width: ... (Claude)" on develop (see git log)
Model: opus
Agents: claude-opus
Id: FIX-R12b-reference-match-width
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-reference-match
Owns: src/renderer/src/components/music/MasteringPanel.tsx (root className only), src/renderer/src/styles.css (Mastering box selectors only), src/renderer/**/music/**/reference*, planning/app/checks/reference-match.mjs, planning/app/shots/reference-match*, docs/help/music/images/reference-match*, planning/reports/FIX-R12b-reference-match-width.md
Must-not-touch: referenceMatch.ts measurement method; Monitoring panel layout (Speakers + Cue stay side by side, lane B 9002c807b); stable checkout/data; runner/release scripts
Tests: npm run typecheck; test/referenceMatch.test.ts; FULL npm test before the commit (CSS change, manager rule 2026-11-10); planning/app/checks/reference-match.mjs at 1366x768 + 1440x900 via hw.ps1 check

## Goal
Fix the high finding of planning/reports/UIREVIEW-R12b-reference-match.md: since lane B 9002c807b made `.monitor-speakers` a
2-up flex box (`flex: 1 1 140px`, styles.css ~877) for Monitoring, every Mastering box (which reuses `.monitor-speakers`) is laid
out two per row. Reference match is 191 px wide (was 404), Strength "Full" and the Reference profile line are clipped, move rows wrap.

## Checkpoints
1. Mastering boxes one per row again at full Tools-column width: add a modifier class to MasteringPanel's root (e.g.
   `mixer-monitor mixer-mastering`) and `.mixer-mastering > .monitor-speakers { flex: 1 1 100%; }` (use tokens; do not touch
   the Monitoring rule). Done when the harness reports the Reference match panel `w >= 360` in all 7 themes at 1366x768 and
   1440x900, and a Monitoring shot (existing monitoring check or a quick Read of the Tools â€º Monitoring area) still shows
   Speakers + Cue side by side.
2. Clipping gone: Gentle / Normal / Full all visible, Reference and Mix profile lines wrap (no overflow under the scroll bar),
   each move row one line (`h <= 28`). Done when the harness asserts: panel `scrollWidth <= clientWidth`, the Full segment's right
   edge inside the panel, move rows `h <= 28`; and the shots are Read (light, mirage, hc at both sizes).
3. Harness: raise the width check from `w > 200` to `w >= 360`; add a shot that frames the comparison table
   (`reference-match-table-<theme>-<size>.png`, scroll the table into view). Done when both sizes print `passAll`.
4. Help image `docs/help/music/images/reference-match.png` re-shot from the fixed layout (`npm run help:shot -- <shot> <dest>`);
   full npm test + typecheck green; report with real output; Status done; CODEX-LOG line.

## Manager decisions (carried over, claude-opus review)
- Review-loop cap: this is the single fix round for the width regression; no further UIREVIEW is queued after it. Remaining
  visual polish goes to queue-hold.
- No Ctrl K "Reference match" command (reached via music.masteringPanel).
- Capture flow stays as is ("Press Play to capture" hint = optional polish, not in this task).
- Out of scope (note only): Tools header wrapping, mixer strip "WIDTH" label clipping.
