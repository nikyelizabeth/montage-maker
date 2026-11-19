# R14-cut-beat-K7-ui
Agent: claude
Result: partial (checkpoint 1 done; checkpoints 2-5 queued as 0200a5c-R14-cut-beat-K7-ui2; review 0200a5b1)

## What
Checkpoint 1: "Cut to beat" in the Music Video studio. Command `combined.cutToBeat` (category Tools, so local automation never lists it; needs unlocked + studio:combined + project-writable) opens a dialog (Snap to: every beat / 2 / 4 / bar; Move: on the beat / halfway / a quarter; At most: no limit / 0.1 / 0.25 / 0.5 s; Scenes: all / selected). Entries: "Cut to beat" button in the assists bar, Edit > Trim, Ctrl K. Apply runs one `trim.cutToBeat` operation (one undo step) via `runCutToBeat` (src/renderer/src/store/musicVideo/cutToBeatRun.ts). Beats = the song's tempo-map beats (`songBeats`, now exported from MusicVideoAssists.tsx).

## Codex decisions
- The first attempt was a Popover; in the real app it closed itself at once (the assists bar sits in the clipped mixer summary strip, the popover's scroll-into-view fired the dismiss-on-scroll handler). Switched to the shared modal Dialog (found by harness, not by unit test).
- Category Tools (not Edit): Edit would add it to the local-automation allow-list, which needs a security review.
- Beats from the tempo map, not the detector, for Music Video; library.beatsUndo overlay / Video studio entry left to cp5.
- Context-menu entry not done (bar, Edit > Trim and Ctrl K are).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/uxLabelsShortlabel.test.ts test/commands.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts test/uiReachability.test.ts`: pass 68, fail 0 (after adding the command to the command-map doc, shortcut snapshot, inventory via `npm run ui:inventory`; removed a shortLabel equal to the label).
- cutToBeat.test.ts: 6/6 earlier in the session.
- Full `npm test` (CSS changed): tests 6105, pass 6094, fail 1, skipped 10. The 1 failure: test/musicAnalysisSealed.test.ts "protected detection + correction are sealed: no plaintext on disk, never the shared snapshot" (109 ms under load). Re-run alone: 3/3 pass. Recorded in docs/FLAKY.md as a one-off under full-suite load; not quarantined, not related to this change (no music-analysis files touched).
- `npm run build`: ok. `npm run docs:map`: regenerated.
- Harness `planning/app/checks/r14-cut-beat-k7-ui.mjs` (hw.ps1): 7/7 PASS: button in bar; dialog lists Snap to/Move/At most/Scenes; cuts 2.7/6.2/9.1 s -> 2.5/6.0/9.0 s at 120 BPM ("Moved 3, already on the beat 0, out of tolerance 0, refused 0"), 4 clips and lane length 12 s unchanged; one Ctrl+Z restores 2.7/6.2/9.1; Ctrl K lists "Cut to beat". Shot: planning/app/shots/r14-cut-beat-k7-ui-popover-mirage-1366x768.png (Mirage 100%, one theme; other themes left to the UI review).

## Observed, not fixed
- The assists bar at 1366x768 already overlaps (Energy / Cuts / Coverage crowd); one more button makes it a little tighter. For the UI review.
- A leftover harness Electron app from one of my truncated runs may still hold port 9583 (I could not kill processes in this mode); the check now uses port 9586.

## Docs
docs/help/music-video/cut-to-beat.md rewritten (real shot images/cut-to-beat-dialog.png), COVERAGE + OFFLINE-INDEX rows, offline help regenerated, ui-command-map paragraph, MAP.

## Not done / follow-up
Checkpoints 2-5 -> planning/queue/0200a5c-R14-cut-beat-K7-ui2.md. Review -> planning/queue/0200a5b1-UIREVIEW-R14-cut-beat-K7-ui.md.
