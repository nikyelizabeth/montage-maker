# DAW-D17c report
Agent: claude
Result: partial

## Done
- Checkpoint 4: `test/audioStems.test.ts` — MIDI-only tracks: `planStems` gives one stem per instrument track, `stemSection` + `buildInstrumentScore` yields only that track's wire track and notes (pitch 60 vs 36); the unsoloed project plays both. Touched: src/shared/audioRender.ts, src/shared/music/instrumentScore.ts (read only, no change needed).
- `node --import ./test/ts-hooks.mjs --test test/audioStems.test.ts`: tests 1, pass 1, fail 0. `npm run typecheck`: clean.

## Not done (moved to queue/3459c-DAW-D17d)
- Checkpoint 1 native null test, 2 protected plaintext scan, 3 harness shots and per-format exports + help screenshot. These need a new native test and a new harness check run through hw.ps1; not started in this session.
- Stem solo/group-bus decision is therefore still open (to be settled by the null test).

## Codex decision
Split rather than ship unverified hardware claims.
