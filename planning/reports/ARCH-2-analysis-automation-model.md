Task: ARCH-2-analysis-automation-model · Result: done (uncommitted, see Commits)

Changes:
- `src/shared/music/check.ts` (new): shared value checks (`isObj`, `isInt`, `isSample`, `isMusicId`, `isFiniteNum`). Kept free of model imports to avoid a runtime cycle.
- `src/shared/music/model.ts`: uses `check.ts`; `MusicSection` gains three OPTIONAL sections `analysis`, `automation`, `midiVisual`, validated in `validateSection` (a bad one makes the music part `corrupt`, kept unchanged). Version stays 1; no migration step needed (no existing data changes).
- `src/shared/music/analysis.ts` (new): `AnalysisRef` (media, SHA-256 hash, analyser id+version, sample rate, hop, `protected`), `AnalysisData` (dBFS RMS, bands, onsets/beats, tempo), validators with caps checked before iteration, `analysisCacheKey`, `analysisStorage` (protected -> private only), exact-integer sampling `hopIndexAtSample` / `rmsAtSample` / `bandAtSample` / `rmsAtFrame` (frames via timebase), `eventFrames`, deterministic test analyser `analyseRmsTest` (`test-rms` v1).
- `src/shared/music/midiVisual.ts` (new): MIDI event + mapping schema (note/CC -> keyframe property, low..high), `midiToVisualEvents` (ticks -> samples via tempo map -> frames via sync offset; pre-frame-0 events dropped), `visualValueAtFrame` (held between events).
- `src/shared/music/automation.ts` (new): one curve model (points, easing, anchor musical|absolute), `automationAtSample` (audio), `automationAtFrame` (video, via `videoFrameToMusicSample`), `automationPointsFromKeyframes` (keyframe bridge). Uses keyframes' `Easing`, `ease()`, `KF_PROPS` ranges.
- `src/shared/montage/keyframes.ts`: NOT changed.
- `docs/spec/2026-11-04-timing-model.md`: new section 6 (data, sampling, keyframe relation, RT rule, what is not done).
- `test/musicArch2.test.ts` (new): 16 deterministic tests.

Commits: none. TASK.md gives no commit message and the /next rule says commit only when asked, so the changes are left uncommitted on `develop`.

Checks:
- `npm run typecheck`: clean (after two fixes: `fail` helpers became function declarations so TS narrows; a test case corrected to offset 48001).
- `node --import ./test/ts-hooks.mjs --test test/musicArch2.test.ts`: 16 tests, 16 pass, 0 fail.
- `npm test` (full suite, run once): 1946 tests, 1945 pass, 0 fail, 1 skipped (`tokenizer: known CLIP ids`, needs `MM_CLIP_DIR`; pre-existing). Native audio service tests report SKIPPED in the log (toolchain absent, pre-existing).
- `npm run build`: not run (no commit, no release prep).

Agent findings: none consulted (TASK did not ask; this extends a data model and adds no IPC, process or security surface).

Deviations / open questions:
- Scope 1 says the values are stored in the shared cache. This task only defines the references, the cache key and the validators. The cache writer/reader is not built. Protected-media storage is a derived rule (`analysisStorage`), not yet enforced by a writer.
- Scope 5 describes the lock-free meter buffer. It is documented as a rule (spec section 6); nothing new is built on the audio side.
- `musicMediaUses` / missing-media checks do not cover analysis references yet. Changing that alters existing behaviour, so I left it for the stage that wires analysis in.
- Analysers beyond RMS, UI, and wiring automation into video renderers are not done (out of scope).
- Keyframes are unchanged; the relation is a conversion (`automationPointsFromKeyframes`) and shared easing, not a merge.
- HANDOFF.md and CHECKLIST.md were not updated: TASK.md does not say this step completes a checklist item. Please say if it should.

In-app checks: none (no UI in scope).

Manual checks needed: none for this task. Decide whether to commit (suggested message: `ARCH-2: analysis, MIDI visual and automation data model (optional music sections)`).
