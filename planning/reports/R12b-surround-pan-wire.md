# R12b-surround-pan-wire report
Agent: claude-opus
Date: 2026-11-16
Result: partial (cp0, cp1, cp2 done; cp3 engine + cp4 UI/help need files outside Owns -> planning/queue/3713c1b-R12b-surround-engine-ui.md)

## cp0 design note

### Where the stereo engine is today
- The graph is JSON built in TS (`src/shared/audioGraph.ts` `buildGraphDescription`, fed by `src/shared/audioPlayback.ts`), validated in main (`src/main/audioEngine.ts` -> `validateGraphDescription`), parsed natively in `native/audio-service/src/Main.cpp` (`onlyFields(g, "master,panLaw,tracks,...")`) and swapped into `RtEngine` as an immutable `Graph`.
- `RtEngine::render(outL, outR, n)` is stereo end to end: track pan (MX-4 law) happens before the inserts (mono -> L/R), each track's post-fader pair reaches the master accumulators `accL/accR` (double) through exactly one function, `addMasterTerms(o, L, R, n)` (called by `pushTrack` and the parallel join), then the master gain glide, master chain, output guard, DC block, `masterTap`.

### Design
1. **Master bus width.** The graph gains one optional field `masterFormat` (`lcr|5.1|7.1|7.1.4`; absent = stereo). Only the mix INTO the master becomes wide; the master gain, master inserts, meters, `masterTap`, the device output and export stay stereo in this task. The wide master is folded to stereo with `busConversion(format, '2.0')` (ME-4 rules: C and surrounds to their side at -3 dB, LFE dropped) right before the master gain stage. A multichannel device / 5.1 export file is a later task (needs a wide `render()` and a wide master chain).
2. **Where the pan matrix is applied.** In `addMasterTerms`, and only for tracks whose main output is the master. When `g->masterFormat == 0` the function is untouched (same additions, same order), so stereo output is bit-identical by construction. When it is surround, the track's post-fader stereo pair (sourceCount 2) is multiplied by its 2xN pan matrix and added into `accW[N]` (double, preallocated `kMaxSurroundCh = 12` x `kMaxBlock`); after all tracks the fold writes `accL/accR`. Tracks routed to a group/aux keep the stereo path; the group's own output to master is panned like any track. The track's stereo pan still runs before the inserts (the pan matrix then places the resulting pair; centred stereo pan + width 0 = a point source). A mono track enters as its pan-law pair.
3. **Gain smoothing.** Per track slot, `SurroundPanner.h` keeps the current matrix (2 x 12 floats). Once per render segment the target matrix is computed from the base `SurroundPan` + automation lane values at the segment start; the kernel ramps every gain linearly from current to target over the segment (no zipper, no allocation, no locks; `computeMatrix` uses only sin/cos/sqrt on fixed arrays). On a graph swap the slot snaps (the 64-sample crossfade already covers swaps).
4. **Automation.** Lanes `surroundAzimuth|surroundElevation|surroundSpread|surroundWidth|surroundLfe` are track lanes, 0..1 like effect lanes, mapped by `surroundPanFromNorm` (linear degrees). They are read once per segment (the panner is not sample-accurate; the ramp hides the step).
5. **Snapshot fields.** `GraphDescription.masterFormat?` and `GraphTrack.surroundPan?: {azimuth, elevation, spread, width, lfe}` (validated by `parseSurroundPan` in TS and by range checks natively), plus the five lane ids in the existing automation snapshot. `planSpatialProcessing` decides in TS: a stereo/mono/unset master emits neither field, so the stereo graph JSON is unchanged.
6. **Native parity.** `SurroundPanner.h` re-implements `surroundPanMatrix` (same layouts, same ring order, double maths). A TS test writes a fixture table (format x params x sourceCount -> gains) and the native test compares within 1e-6.
7. **Flag.** The whole feature is dark behind `MM_SURROUND=1` (the master format menu and the Inspector panner hide without it; a project that already carries `master.format` still plays it, as data is never ignored silently).

### senior-engineer consult (one round) — verdict "proceed with changes"; all accepted
1. `addMasterTerms` has a third caller (`tapTrack`, solo bus): keep it untouched and stereo; add `addMasterTermsWide`, called by `pushTrack` and the parallel join only when `g->masterFormat != 0`; solo taps stay on the stereo post-fader pair.
2. Zero `accW`, accumulate and fold INSIDE each `mixGraph`/`mixParallel` call (the crossfade renders old and current graph one after the other; folding after both would mix two formats). One shared `accW` scratch is fine.
3. Ramp gains once per (track, segment), never per added term (kind 2/3 add two terms per track; the matrix is linear: same per-sample gain on both terms).
4. Non-finite guard: clamp lane values to 0..1 and force finite matrix gains in the kernel; Main.cpp rejects non-finite / out-of-range fields (matrix state persists, the output guard is after the master).
Recommendations accepted: matrix state lives in `SlotState` (the crossfade copy then advances a discarded copy), snapped in the existing `slots[i].snap` handler and when `masterFormat` changes; targets computed once per segment next to `computeTargets` (workers only read); `accW` allocated in the constructor, 12 x `kMaxBlock`; `onlyFields` for `surroundPan`, `masterFormat` a string enum (unknown rejected); bit-identity test with and without `MM_SURROUND`, including a crossfade block. Documented v1 limits: the stereo pan before the surround pan double-places the signal, and the stereo fold is not the stereo pan law.

### Owns gap (decided)
cp3 needs `src/shared/audioGraph.ts`, `src/shared/audioPlayback.ts`, `native/audio-service/src/Main.cpp` and the automation snapshot builder, none of which are in this task's Owns. I do cp0-cp2 here (all inside Owns) and move cp3-cp4 into one follow-up that lists those files.

## What was delivered
- **cp1 project fields** (`src/shared/music/model.ts`): optional `master.format` (lcr, 5.1, 7.1, 7.1.4 only; "2.0", mono and anything else refused, so stereo is always "absent") and `MusicTrack.surroundPan` (validated by `parseSurroundPan`; refused on track types without an output). Read keeps the stored object as written (no default filling) and a stereo master keeps panner data. A stereo project reads/saves with no new keys and its graph text has no surround field.
- **requires-features deferred**: the `requires` stamp lives in `src/shared/montage/migrate.ts` (KNOWN_FEATURES / deriveRequires), outside Owns. Safe meanwhile: the music section keeps unknown keys on every level, so an older build opens such a project as stereo and keeps the fields. Moved to the follow-up cp1.
- **cp2 native kernel** `native/audio-service/src/SurroundPanner.h`: header-only, audio-thread safe (fixed arrays, no allocation/locks). `computeMatrix` re-implements `surroundPanMatrix` (same layouts and ring order); `sanitize` clamps and maps non-finite values to defaults (consult blocker 4); `fromNorm` mirrors `surroundPanFromNorm`; `Ramp` keeps the begin/addTerm/end split so a track that adds two terms per segment gets the same gains for both (consult blocker 3), snaps on first use and on a format/source-count change.
- Parity: `test/surroundPanFixture.test.ts` checks the committed table `test/fixtures/surround-pan-matrix.txt` (24 rows: every format x mono/stereo, on-speaker, between speakers, wrap at ±180, elevation, spread, width, LFE) against the TS reference. Native `mm-surround-test` (new CMake target) reads the same table and compares within 1e-6, and `test/surroundNative.test.ts` runs it from `npm test` (skips when not built, like dspEngine.test.ts).

## Commits
- 58a829964 cp0+cp1: design note + consult findings; model fields; test/surroundModel.test.ts
- final commit: cp2 (SurroundPanner.h, surround_test.cpp, CMake target, fixture + its TS test, native runner test), report, log line, STATE, follow-up

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/surroundModel.test.ts test/surroundPan.test.ts test/panLaw.test.ts`: tests 21, pass 21, fail 0.
- `test/musicModel.test.ts`: dot reporter, 15 dots, no failures.
- `test/surroundPanFixture.test.ts`: pass 1 (after writing the fixture from the test's printed expected text).
- `cmake --build native/audio-service/build --config Release --target mm_surround_test`: built `mm-surround-test.exe`.
- `test/surroundNative.test.ts`: pass 1; native output "fixture parity | rows 24, worst error 5e-11 | stereo, bad source count, sanitising | 5.1 mono source at azimuth 30 plays from L only | ramp: linear per segment, same gains for every term, snap | surround: all passed".
- `npm run typecheck`: clean. `npm run docs:map`: regenerated (new module/test files).
- Full `npm test` (once, before the last commit): tests 5547, pass 5539, fail 0, cancelled 0, skipped 8.
- `npm run test:native`: tests 128, pass 126, fail 0, cancelled 0, skipped 2.
- Not run: `npm run build` (no UI/build change), RT soak (RtEngine.h not changed: the kernel is not on the RT path yet).

## UI self-review
No UI in this task (cp4 moved to the follow-up), so no screenshots.

## Decisions
- Stopped at cp2 for Owns, not for bit-identity: the engine wiring needs audioGraph.ts / audioPlayback.ts / Main.cpp / migrate.ts. Nothing in the engine changed, so stereo output is untouched.
- No model commands yet (setMasterFormat / setSurroundPan touch the command union, labels and undo tables): with the UI in the follow-up.
- Fixture kept at 24 rows with 10 significant digits (well below the 1e-6 tolerance) so the committed table stays small and reviewable.
- `mm-surround-test` is run from `npm test` through test/surroundNative.test.ts; adding it to `test:native` needs package.json (follow-up, optional).
- Temp file left outside the repo: %TEMP%\mm-gen-surround\gen.ts (an unused generator; running it was refused, harmless).

## Follow-ups
- planning/queue/3713c1b-R12b-surround-engine-ui.md (Status: ready, large, claude-opus): graph fields + Main.cpp parse + commands + requires stamp; engine wide master with the accepted blockers; automation lanes; Inspector panner, help, shots, one UIREVIEW.

## Manager: delete
none

## Re-promotion note (2026-11-20, claude-opus)
Task was promoted again after completion. cp0+cp1 58a829964 and cp2 af41c9741 are on HEAD; the follow-up work (engine wide master caf072e1b, lanes 59aad8b4f/b8e188a7d, RT soak 5a5ea2b7c, UIREVIEW f2c17c37a + fix bc2dae3f7) is also on HEAD. Re-run: surroundModel + surroundPan + surroundPanFixture + surroundNative 20/20 pass, 0 fail; `npm run typecheck` clean. No code change, no new task. Note: planning/queue/3713c1b-R12b-surround-engine-ui.md still says `Status: ready` although its work is on HEAD (caf072e1b etc.); left untouched (agents do not edit queue files) — manager may retire it. Entry tree was dirty (planning/app shots/checks, docs/HEALTH.md, journeys results, planning/CODEX-TASK.md); those paths were not committed.
Result: done (original partial + follow-up already delivered)
