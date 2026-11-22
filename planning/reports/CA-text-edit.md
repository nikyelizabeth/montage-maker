# CA-text-edit — text-based editing (NF-2)

Agent: Claude
Result: done
Release: 1.8.3

## What
"Edit by transcript" in Titles & text (Advanced): pick a Library-backed video, see its transcript words, click to seek (both ways with the playhead), Shift+click / Shift+arrows to select, Delete or "Cut selection" ripples the words out as ONE undo step. Filler words (um, uh, …) and pauses ≥ 0.8 s are listed for review: nothing is cut until ticked and applied. Sources are never touched.

## Files
- `src/shared/montage/textCut.ts` (new, pure): `transcriptWords`, `findCandidates`, `wordAt`, `sourceToMontage`, `montageToSource`, `mergeRanges`, `cutSourceRanges` (reuses `splitClip` + `rippleRemove`, so lane locks and sync lock apply).
- `src/renderer/src/store/transcriptEdit.ts` (new): `loadTranscript`, `cutTranscriptRanges` (dry run on a copy, then one `store.edit`).
- `src/renderer/src/components/TranscriptPanel.tsx` (new); mounted in `TextPanel.tsx` as a `<details>` (not Quick).
- `src/main/library/service.ts` `libraryTranscriptSegments`, IPC `text:transcriptSegments`, preload `text.transcriptSegments`. Protected items refuse (fail closed); nothing added to exposed-commands.json; no new command ids (inventory unchanged).
- `test/transcriptTextCut.test.ts`, `planning/app/checks/ca-text-edit.mjs`, `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/transcriptTextCut.test.ts test/ripple.test.ts test/captions.test.ts`: 21 pass, 0 fail.
- `npm run typecheck`: clean. `npm run lint:boundaries`: "UI layers … ratchet ok" (IPC moved into the store after the first run failed).
- `npm run ui:inventory`: no missing items. `npm run docs:map`: regenerated (check was stale before).
- Harness `planning/hw.ps1 check planning/app/checks/ca-text-edit.mjs`: ALL PASS 6 (words listed 7; cut 3 s -> 2.233 s; undo -> 3 s). Shots: `planning/app/shots/ca-text-edit-panel.png`, `ca-text-edit-cut.png`.
- Full `npm test` was NOT run this session (other lane A features of the stage remain).

## Codex decisions / deviations
- Transcripts have segment timing only, so word times are an even split per segment; the panel says so.
- No speaker labels: the transcript data has none (deferred until diarisation exists; pyannote is excluded by owner).
- Panel is in Advanced only; Quick/Standard/Pro screenshots beyond Advanced and ≤1280×800 not taken (left to UIREVIEW).
- Filler harness case (pause/filler list) is covered by unit tests only; the stub transcript has no filler.
- Library-added video only (needs `assetId`); disk-only media shows a hint.
- Virtualisation is `content-visibility:auto` per segment, not a windowed list; no long-transcript budget measured.

## Not done / follow-ups
- UIREVIEW queued: `planning/queue/2000a11b-UIREVIEW-CA-text-edit.md`.
- Long-transcript budget test, harness for filler apply, multi-mode shots.
- Full `npm test` before the stage's last commit.
