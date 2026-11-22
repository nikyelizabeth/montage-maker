# IN-sync report
Agent: Claude
Result: partial

## What
Checkpoints 1–2 (core) done: `src/shared/ingest/sync.ts` — pure, no fs/network/Electron.
- Owns confirmed disjoint from Music `timecodeSync.*` (reuses only `timecodeToFrames`/`Fps` from `shared/music/timebase`).
- `matchByStartTime` (timecode or BWF time reference): matched / missing / mismatch / ambiguous. Overlapping duplicates are refused unless reel/tape or iXML scene+take narrows to exactly one; never first-wins.
- `correlateWaveforms` + `judgeWaveform`: envelope cross-correlation, refuses weak (peak < 0.3) or ambiguous (rival lobe > 0.8 of peak) alignments.
- `summariseSync` text report.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/ingest-sync.test.ts` → tests 6, pass 6, fail 0 (TC match/offset, missing TC, duplicate reels, BWF match/mismatch/narrowing, waveform delay recovery, unrelated + repetitive refusal).
`npm run typecheck` → clean (tsc --noEmit, no errors).
Full suite / build not run (not the last commit of the stage).

## Not done
Main-process worker (reading TC/BWF from files, decoding audio), IPC, command, IngestSyncPanel, harness, screenshots, MAP regen → queued as `planning/queue/IN-sync-b-worker-and-panel.md`. Protected-media and RT-thread acceptance apply there (the core touches neither).

## Deviations
Decoding/file access deliberately left out of the shared module so it stays pure; waveform correlation is time-domain on a decimated envelope (bounded by maxLag), adequate for ±seconds offsets, not sub-sample.
