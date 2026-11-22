# FIX-R12b-reference-match-width
Agent: claude-opus
Result: done

Journey status: the Music mix/master "reference match" stage works end to end again with its intended layout. The harness passes all checks (passAll) at 1366x768 and 1440x900. No journey stage regressed.

## What / why
- UIREVIEW-R12b-reference-match high finding: lane B 9002c807b made `.monitor-speakers` a 2-up flex box (`flex: 1 1 140px`) for Monitoring. Every Mastering box reuses that class, so the boxes were laid out two per row. Reference match was 191 px wide.
- Fix (touched modules: renderer music components + styles.css, Mastering selectors only):
  - `MasteringPanel.tsx`: root `className="mixer-monitor mixer-mastering"`.
  - `styles.css`: `.mixer-mastering > .monitor-speakers { flex: 1 1 100%; }`. This puts each Mastering box on its own row. The Monitoring rule is untouched.
  - The Reference profile line was still clipped at full width. It follows the hidden `<input type=file>`, so the global `input + .muted { white-space: nowrap }` (unit-label rule, styles.css ~1942) matched it. The fix is a `refmatch-profile` class on both profile lines in `referenceMatchPanel.tsx` plus `.monitor-speakers > .refmatch-profile { white-space: normal; overflow-wrap: anywhere; min-width: 0 }`.
- Harness `planning/app/checks/reference-match.mjs`:
  - The width check is now `w >= 360` in all 7 themes.
  - New assertions: panel `scrollWidth <= clientWidth`, the Full segment inside the panel, both profile lines fit, and every move row `h <= 28`.
  - New `reference-match-table-<theme>-<size>.png` shots frame the comparison table.
  - Diagnostics (sw/cw, line CSS, overflowing descendants) are printed for future regressions.
- Not touched: the referenceMatch.ts measurement method and the Monitoring layout.

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `test/referenceMatch.test.ts`: tests 9, pass 9, fail 0.
- Full `npm test`: tests 6903, pass 6891, fail 0, cancelled 0, skipped 12.
- `npm run build`: built OK.
- `npm run docs:map:check`: reported stale. I regenerated it with `npm run docs:map` (2948 files) and committed the map.

## In-app checks (hw.ps1 check)
- `reference-match.mjs 1366x768`: passAll. Panel w=389 (was 191), sw 387 = cw 387, fullInside true, linesFit true, move rows 24/24/24/24 px, in all 7 themes.
- `reference-match.mjs 1440x900`: passAll, with the same numbers.
- Shots read:
  - reference-match-light-1366x768, -hc-1366x768, -light-1440x900, -table-light-1366x768, -table-light-1440x900, -capture-mirage-1440x900.
  - Gentle / Normal / Full are all visible.
  - The Reference line wraps to 2 lines inside the box.
  - The moves are one line each.
  - Preview / Undo are full width.
- Monitoring: `r12b-monitor-speakers.mjs` shot `r12b-monitor-speakers-default-mirage-1366x768.png` shows Speakers and Cue still side by side. That check prints `FAIL: no horizontal overflow ...`: the Speakers setup box is 173 px wide with overflowX. This comes from the Monitoring 2-up layout (lane B 9002c807b), which this task must not touch. My selectors (`.mixer-mastering`, `.refmatch-profile`) cannot match the Monitoring panel, so this FAIL is not caused by this fix. Its rewritten shots were not committed.

## Difference table (UIREVIEW findings vs app)
| element | review | app now | status |
|---|---|---|---|
| Mastering boxes | 2 per row, 191 px | 1 per row, 389 px | fixed |
| Strength "Full" | clipped | visible inside panel | fixed |
| Reference profile line | overflowed under the scroll bar | wraps (2 lines) | fixed |
| Move rows | wrapped | one line, 24 px | fixed |

## Help
- `docs/help/music/images/reference-match.png` was re-shot from `reference-match-light-1366x768.png` (`npm run help:shot`).
- The image alt text in `docs/help/music/reference-match.md` (not in Owns) also lists the comparison table values. Those values are in the table shot, not in this image. Small follow-up: shorten the alt text or use a taller shot.

## Follow-ups (not in scope)
- Monitoring Speakers setup box overflows horizontally at 173 px (r12b-monitor-speakers check FAIL, from lane B 9002c807b's 2-up layout). Suggested for queue-hold or a Monitoring fix task.
- The help alt text noted above.
- Per the manager decisions, no further UIREVIEW was queued.

## Deviations
- Pre-existing dirty planning files (CODEX-LOG.md, CODEX-TASK.md, many planning/app shots/checks) were not committed. The STATE / Status / log line are updated in the working tree.

Commits: see Output line in CODEX-TASK.md / git log (subject "FIX-R12b-reference-match-width ... (Claude)").
