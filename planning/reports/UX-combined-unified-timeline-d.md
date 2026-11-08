# UX-combined-unified-timeline-d
Agent: Claude
Result: done

## Journey status
Combined Studio: scrub on the music ruler or the playhead flag moves the video and the music to the same second; one playhead spans both groups. No journey regressed (full suite below).

## What / why
- cp1 `store/combinedPlayheadLink.ts`: one-way link, no audio-thread/IPC change (uses the existing `locate`). Video `seek` -> `videoSeekedLinked` (music playhead + locate); Arrangement ruler scrub -> `musicSeekedLinked` -> registered video `seekRaw` (no echo). Test `test/combinedPlayheadLink.test.ts` 3 pass: both equal after a scrub from either side.
- cp2 `components/CombinedPlayhead.tsx` in `.combined-timeline` (App.tsx), x = labelW + t*pps - scrollX from `useCombinedAxis`; TimelineView does not render its `.ph` when `linkAxis`, Arrangement skips its `Playhead` when linked. Harness `planning/app/checks/ux-combined-playhead.mjs`: 3 PASS (one `.ph` in combined-timeline, music `.arr-head` 150 px, ruler click moves the one playhead 150 -> 445.8 for click x 451).
- cp3: video label cells already draw the TRACK_BAND_W colour band, name and M/S (TimelineView canvas, lines ~1029-1052, 1323); both sides use `clampLabelW(tv.labelW)`. No change needed (Codex decision: not rewritten).
- cp4: `reports/fidelity/combined.png` recomposed (CombinedV5 | app), FIDELITY-GATE.md ticked.

## Commits
32fca310 (cp1), 11776b83 (cp2), cp4 commit follows this report.

## Checks
- typecheck: clean. build: ok.
- Full `npm test`: tests 2868, pass 2867, fail 0, skipped 1.
- Shots: planning/reports/fidelity/combined-playhead.png, combined.png.

## Not done / known
- The flag sits at the top of the video group, not on the bar ruler.
- While music alone plays, the line follows the video clock (the overlay reads the video playhead); a music-clock-driven line is a later step.
- Lyrics/Multicam/Pulse stay hidden per the task.
