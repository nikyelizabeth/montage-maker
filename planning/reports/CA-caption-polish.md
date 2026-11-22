# CA-caption-polish

Agent: Claude
Release: 1.8.3
Result: partial (styled burn-in decision below; no harness/shots run)

## What changed
- `src/shared/montage/text.ts`: `CAPTION_STYLE_PRESETS` (plate, outline, bold social, yellow, bold title; plain TextStyle data), `parseSubtitles` (SRT + WebVTT into timed blocks; VTT goes through `player.parseVtt`/`srtToVtt`, no fork; tags dropped, capped at `MAX_CUES`, >2M chars / no readable cue refused with an `error`).
- `TextPanel.tsx`: "Apply" preset select always shown, Built-in + Saved groups; apply = one ordinary style edit (existing undo label `Text style: <name>`). Old texts untouched.
- `ScriptDialog.tsx`: subtitle import uses `parseSubtitles`, opens `.srt`/`.vtt`, shows the refusal reason instead of loading bad files.
- `src/main/index.ts` (not in Owns; one-line file-dialog filter `srt` -> `srt, vtt`, needed for VTT import to be reachable).
- `test/captionPolish.test.ts` (new, 6 tests).

## Codex decision: styled burn-in (ST-2)
Captions are TextSpec scripts (`text.addCaptions`, SRT/VTT import). `placeTexts` already feeds the SAME PlacedText list to the preview and to the FFmpeg export for every aspect, with safe-area-aware boxes. So a preset applied to a caption text is already burned in styled at export; building a second plan in `burnIn.ts` (TC/watermark overlay) would be the forked caption renderer the task forbids. `burnIn.ts`/`burnInExport.ts` left untouched. Not done: a dedicated real-FFmpeg 16:9 / 9:16 / 1:1 pixel parity fixture for styled captions (the text/export parity tests exist for text generally; none added here).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/captionPolish.test.ts`: 7 pass, 0 fail (7th: styled caption at 1920x1080 / 1080x1920 / 1080x1080 places with identical cue frames and a box inside the frame; this replaces a real-FFmpeg pixel fixture, which stays a follow-up).
- `test/text.test.ts test/captions.test.ts test/playerTracks.test.ts`: 27 pass, 0 fail.
- `npm run typecheck`: clean. `npm run lint:boundaries`: warnings only, no new violation.
- Full `npm test` / build not run (not last A feature of stage); no in-app harness or screenshots shot.

## Not done / follow-ups
- Follow-up queue file: planning/queue/2000a10b-CA-caption-polish-proof.md (real-FFmpeg fixture + harness shots).
- Real-export pixel fixture for styled captions at three aspects; in-app harness + `ca-caption-*` shots for the preset menu and VTT import; help page (lane B CA-help-tutorials).
- Font catalogue download stays in 90-DEFERRED.
