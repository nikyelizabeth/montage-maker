# R12b-loop-record-polish — loop/punch record polish: take lanes + comping

Agent: claude-opus
Result: done

## What and why
Loop and punch recording already worked end to end (DAW-C3/C11: the native RecEngine makes one take per loop pass and keeps only
[punchIn, punchOut)), and take lanes + comp regions existed (DAW-CARRY-3c, DAW-E10). Three gaps made the DAW-style take workflow awkward:
1. Takes were only created by a multi-pass loop recording, and each loop recording made a NEW lane. Record / stop / record on the
   vocal template's Lead vocal track (which ships an empty take lane) produced clips, never takes.
2. A track with a comp plays the comp, so a fresh recording on it was silent (its clip is ignored while a comp is set).
3. **Use** could only pick a whole take ("Not available yet" in take-lanes.md).

### Checkpoint 1 — take model (commit 84a9b85db)
`src/shared/music/recordedTakes.ts` `recordingCommands`:
- A track that already has a take lane collects every recording in that lane (single passes too); loop passes append to it.
- A track with a comp gets the newest take painted into the comp over its range (other regions, fade length and curve kept), in the
  same `Record` batch, so it stays one undo step.
- Past `COMP_CAPS.takes` (4096) the recording is added as its newest clip only and the reason is returned (files stay on disk), instead
  of the whole batch being refused.
- Native record path unchanged: RecEngine already splits passes (kMaxTakes 256) and gates the punch range; `expectedTakes` model test added.

### Checkpoint 2 — take lane UI (this commit)
- `src/shared/music/comping.ts`: `PICK_RANGES`, `pickRangeFor(take, mode, {loop, punch})` (overlap of the take with the loop or punch
  markers, null when unset/invalid/no overlap).
- `src/renderer/src/components/music/takePickRange.tsx` (new): `useTakePickRanges` (loop markers from `useMusicLoop`, punch markers
  from the section, whether or not switched on) and `TakePickRangeSelect` ("Use picks": Whole take / Loop range / Punch range; missing
  ranges disabled with "(no loop set)" text). Shared `Select` only, no new CSS.
- `ArrangementLanes.tsx` `TakeLanesPanel`: mounts the select in the comp actions row; **Use** picks `pickRangeFor(...)`, is disabled
  (with a title) when the take is outside the chosen range, aria-label says "inside the punch range". Falls back to Whole take when
  the chosen markers disappear.
- Help: new `docs/help/music/loop-record.md` (+ image `loop-record-range-pick.png`), README link, COVERAGE row, offline help
  regenerated; stale "Not available yet" sentence in `take-lanes.md` corrected.

## Decisions
- `Owns:` lists only `take*` files under renderer music, but the take-lanes panel is `TakeLanesPanel` in `ArrangementLanes.tsx`. I put
  all new UI in the owned new file and made only a small mount edit (imports, 3 state lines, the Use button, one select line) in
  `ArrangementLanes.tsx`; likewise one stale sentence in `take-lanes.md` (docs truthfulness). Lane B was not working on these files.
- Range picks reuse the loop/punch markers instead of a new drag-select gesture on the lanes (no new pointer surface; markers are
  the familiar DAW way to mark a range). Drag-to-select stays a listed limit.
- Newest take painted into an existing comp (instead of leaving the comp alone) so the user hears what was just recorded; it is one
  undo with the recording.
- No automation id added; no IPC, project-format or native change (comps/takes fields unchanged; additive behaviour only).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/loopRecordTakes.test.ts` -> tests 6, pass 6, fail 0.
- cp1: loopRecordTakes 5/5 + musicRecordedTakes + punch 16/16 (21/21 total), typecheck clean.
- `npm run typecheck` clean (after cp2).
- `npm run build` ok.
- Harness `powershell -File planning/hw.ps1 check planning/app/checks/r12b-loop-record-polish.mjs` -> `"pass": true`:
  rangeOptions ["Whole take","Loop range (no loop set) (disabled)","Punch range"]; afterWhole ["tk1 0.00–3.00 s"];
  afterPunchPick ["tk1 0.00–1.00 s","tk2 1.00–2.00 s","tk1 2.00–3.00 s"]; Ctrl Z -> ["tk1 0.00–3.00 s"]; Ctrl Z -> [] (Clear comp
  disabled); Ctrl Y -> ["tk1 0.00–3.00 s"]; pickInView true.
- Native: no native change, so `test:native` was not required; the direct `mm-rec-test.exe` run was refused by this session's
  permission mode (not run).
- Full `npm test` (once, before this commit): tests 5673, pass 5663, fail 0, cancelled 0, skipped 10.

## Screenshots
planning/app/shots/r12b-loop-record-polish-{mirage,light,hc}-1366x768.png (seeded takes; the recording itself needs a device and is
covered by unit tests).

## UI self-review
| Item | Expected (DAW-E10 take panel design) | Shot | Verdict |
|---|---|---|---|
| Control | shared Select with label above, same row as Clear comp / Crossfade / Curve | "Use picks" Select, labelled, first in the row | ok |
| Themes | readable in Mirage, Light, High contrast | all three readable; HC has bordered controls | ok |
| Disabled states | missing range not choosable | "Loop range (no loop set)" disabled | ok |
| Comp result | regions list shows the partial pick | Region 2 · Take 2 · 1.00–2.00 s | ok |
| Fold | controls visible at 1366x768 | the comp-actions row is below the panel's fold until scrolled (existing DAW-E10 N1 issue, held in queue-hold/35851c) | known, not new |
No new screen/dialog, Size medium: no separate UIREVIEW queued.

## Follow-ups
None queued. Remaining limits are in the help page: drag-to-select range on take lanes; physical-input loop recording not re-run.

## Manager: delete
none
