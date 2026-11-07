# DAW-D13b2: sample slice editor (waveform, equal slicing, marker drag, help)

Agent: claude (Claude Haiku 5.5)
Result: partial
Journey status: sampler editor now lets a user slice a sample by count, drag a marker with undo, and see the slices after save and reopen. Audition (cp2) is not built, so the journey "slice then audition" is not complete. No new journey stage is claimed beyond slicing.

## Commits
- b1ca8aa: cp1 waveform with slice markers in the sampler editor (SampleSlices.tsx, SamplerEditor.tsx, docs/MAP.md, harness check).
- cp3 (partial): help section and screenshot in docs/help/music/sampler.md and docs/help/music/images/sample-slices.png. Commit subject in git log.

## What was built (cp1)
- Each sampler zone with a sample gets a "Slices: <name>" panel under the zone table (`SampleSlices.tsx`).
- Waveform of the whole sample, drawn from the existing peaks path (`audio:playback:peaks`), with one marker per slice boundary.
- "Slice equally" with a count from 2 to 64, through the shared `sliceZoneEqual`.
- "Slice at onsets" is disabled with the shared reason "No analysis yet for this sample." because no analysis store exists for samples. Nothing invents onsets.
- Marker drag: one `setZoneSlices` per drag, committed as one undoable `setInstrument`. Markers keep order (each stays between its neighbours). Arrow keys nudge a marker by total/1000 samples, one undo step each.
- "Clear slices" removes all markers.
- Markers are sample positions at the file's own rate. They are stripped before the audio wire and from patch export (unchanged from DAW-D13b cp1).

## Decisions made (Codex decision / Claude decision)
- Protected samples: the peaks path decrypts in memory and keeps peaks in the encrypted waves cache (`src/main/audioSources.ts`). No plaintext file or shared-cache entry is written by this UI. The waveform is therefore shown for protected samples too. The "waveform unavailable" label covers any case where the peaks call fails.
- Total length of a zone's sample = `round(duration * source.sampleRate)`. `source.sampleRate` falls back to the section rate when the importer could not read the file rate, so marker positions can be off in that rare case. Recorded as a known limit.
- `planning/CODEX-TASK.md` is outside this task's "except Status line" rule for the STATE block. STATE was added to the working copy only (the file was already dirty from the planner) and is not committed.
- Peaks loader is a copy of `peaksOf` in ArrangementLanes.tsx, because ArrangementLanes.tsx is outside Owns.
- Styling is inline for marker positions; styles.css is outside Owns.

## Checkpoint status
- cp1: done. Typecheck clean, unit tests below, harness 11/11.
- cp2 (audition): NOT done. Stopped before code. Reason: the sampler wire (`WireSamplerZone`) has `startOffset` but no end offset, and the only sampler route is the transport on the project section (`audio:playback:sync`, `audio:transport`, `src/main/instrumentLive.ts`). Playing one slice without changing the project or the transport needs a design decision and a senior-engineer review, which the task requires before any new IPC or audio route. Follow-up: planning/queue/3440d-DAW-D13b3-slice-audition-and-finish.md.
- cp3: partial. Help page and screenshot done. HANDOFF/CHECKLIST not updated because the DAW-D13b stage is not complete. Full `npm test` and `npm run build` were run once (below).

## Verification (real output)
- `npm run typecheck`: `tsc --noEmit` completed with no output (clean).
- `node --import ./test/ts-hooks.mjs --test test/sampleSlicesCommands.test.ts test/samplerEdit.test.ts`: `ℹ tests 11`, `ℹ pass 11`, `ℹ fail 0`, `ℹ skipped 0`.
- Harness: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-slices-editor.mjs` (after `npm run build`, which the harness needs. Earlier runs failed for two reasons: a one-note clip did not open the editor, and the next run used the old build, which had no slice panel. Both were fixed before the passing runs):
  ```
  PASS the Sampler editor is shown for the instrument clip
  PASS a sampler zone exists
  PASS onset control is disabled with the reason (no analysis yet)
  PASS the reason is shown
  PASS Slice equally makes 4 slices (3 markers) [12000,24000,36000]
  PASS the markers are at 1/4, 2/4, 3/4 of the sample [12000,24000,36000]
  PASS the waveform is drawn (peaks ready) "ready"
  PASS dragging a marker moves it (one edit) {"equal":[12000,24000,36000],"dragged":[12000,29760,36000]}
  PASS Ctrl+Z restores the equal markers exactly {"equal":[12000,24000,36000],"afterUndo":[12000,24000,36000]}
  PASS Ctrl+Y redoes the drag [12000,29760,36000]
  PASS save and reopen keep the slice markers identical {"before":"[12000,29760,36000]","after":"[12000,29760,36000]"}
  11/11 passed
  ```
  Screenshot: planning/app/shots/sample-slices-editor.png (copied to docs/help/music/images/sample-slices.png).
- `npm test`: `ℹ tests 2526`, `ℹ pass 2525`, `ℹ fail 0`, `ℹ skipped 1` (run before the help-only commit; no source change since the build).
- `npm run build`: completed (electron-vite build, renderer and main/preload built, no errors). Two existing INEFFECTIVE_DYNAMIC_IMPORT warnings are unchanged by this task.
- `npm run docs:map`: regenerated docs/MAP.md (1108 inventoried files).

## Not verified
- Sound from the slice markers: none. Slices do not change playback yet.
- Hardware audio: this environment has no audio device ("Audio: unavailable. No audio device is open."). Nothing here is hardware-verified.

## Follow-ups
- planning/queue/3440d-DAW-D13b3-slice-audition-and-finish.md (audition design review, audition with protected-path check, help and stage close).
- One-shot conversion needs a wire end field: its own senior-engineer review (manager decision, not started).
- Share the peaks loader between ArrangementLanes.tsx and SampleSlices.tsx; move marker styles into styles.css (later cleanup).
