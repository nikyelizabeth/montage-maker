# R12b-surround-pan report
Agent: claude-opus
Date: 2026-11-16
Result: partial (cp1 done; cp2 stereo-gate proof done; the engine wiring, UI mount, help and shots are moved to planning/queue/3713c1-R12b-surround-pan-wire.md)

## What and why
The task asks for a surround panner (DSP + UI) and a layouts registry, with stereo projects untouched. What I found first:
- The bus formats (`src/shared/music/busFormat.ts`: mono, 2.0, LCR, 5.1, 7.1, 7.1.4) are pure model code. Nothing in the project model, main process or native engine uses them (`busFormat` is used only by its own test). The engine master is stereo.
- This task's Owns allows only `surround*` / `pan*` files. A project field (model.ts), automation props (automation.ts, which has a closed `AUTOMATION_PROPS` list), an engine bus (RtEngine.h), a native test target (CMakeLists.txt) and an Inspector mount point are all outside Owns.

So a native kernel or a UI control written now would have no wide bus to feed, no field to store into, no mount point and no test target. That would be dead or unverifiable code. I built the complete, tested reference layer this task owns, plus the stereo gate. The audible and visible parts go to one combined follow-up with the Owns they need.

Delivered in `src/shared/music/surroundPan.ts`:
- Panner layout registry for LCR, 5.1, 7.1 and 7.1.4, built from busFormat.ts. Ear-level and height rings are sorted by azimuth and LFE is kept apart. Speakers use nominal angles and generic names only.
- Gain law: pairwise constant-power panning around each ring (wraps across ±180, including LCR's open ring), with these controls:
  - Elevation moves power between the ear ring and the height ring by cos/sin.
  - Spread (0..1) blends towards an even spread and keeps power at 1.
  - Width (stereo sources) places the left and right inputs at azimuth ± width/2.
  - The LFE send is added outside the power sum.
  - The output is a dense destination-major matrix, the same shape as `BusConversion`, so the native kernel can read it row by row.
- `parseSurroundPan` (project/IPC validation: defaults, ranges, rejects unknown fields).
- Automation: 5 parameters (azimuth, elevation, spread, width, lfe) as normalised 0..1 lanes, the same as effect lanes, with `surroundPanToNorm`, `surroundPanFromNorm` and `surroundPanWithLanes`.
- The stereo gate, `planSpatialProcessing(masterFormat, tracks)`. A mono, stereo or unset master returns `{ spatial: false }` without reading any track's panner data. A surround master gets one matrix per track. Missing data gets the default; invalid data also gets the default and is listed in `invalid`. Stored data is never rewritten.
- `applySurroundPan`: the reference for offline paths and tests. It never writes the source.

Not changed: the stereo pan law and stereo master path, the project format (no new fields) and the native engine.

## Commits
- 53acbdcb3 1.6.12 mix: R12b-surround-pan cp1 (surroundPan.ts, test/surroundPan.test.ts, regenerated docs/MAP.md)
- final commit: this report, CODEX-LOG line, task Status/STATE, follow-up task

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/surroundPan.test.ts`: tests 13, pass 13, fail 0. Covers:
  - registry ring order;
  - mono, stereo and unset formats have no panner;
  - a source on a speaker plays from that speaker only;
  - constant-power splits and the wrap behind the listener (5.1, LCR, 7.1);
  - power = 1 over every format × azimuth (7.5° steps) × elevation × spread;
  - elevation to the heights, and ignored without heights;
  - spread = even;
  - LFE send for mono and stereo sources;
  - stereo width;
  - parse;
  - lanes;
  - applySurroundPan;
  - **stereo gate**: a poisoned getter on the track's `surroundPan` throws if read, and the plan for '2.0', 'mono' and unset is still `{ spatial: false }`;
  - surround plan defaults and the invalid list.
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `npm run docs:map:check` was stale after the new module; `npm run docs:map` regenerated it (5 lines changed).
- Full `npm test` (once, before the last commit): tests 5541, pass 5533, fail 0, cancelled 0, skipped 8.
- Not run: `npm run build` (no UI or build change); `npm run test:native` and the RT soak (native/ was not touched).

## UI self-review
No UI was shipped in this task (nothing to mount it in within Owns), so there are no screenshots. The follow-up's cp4 covers the panner control, help page, harness shots and the self-review table. It also queues one UIREVIEW, because the panner is a brand-new control.

## Decisions
- I built the reference layer only and did not write an unmounted UI or an unbuilt native kernel. Writing either would have left unverifiable code, and the rules forbid presenting mocks as done.
- Task Status is set to `done` with Result: partial. All remaining checkpoints are in one combined follow-up (3713c1), so leaving this task `ready` would make the runner redo it under the same narrow Owns.
- Azimuth automation interpolates linearly in degrees (documented). A shortest-arc option is polish.
- Patent: classic pairwise amplitude panning. No brand layouts, no object renderer.

## Follow-ups
- planning/queue/3713c1-R12b-surround-pan-wire.md (Status: ready, large, claude-opus) covers:
  - cp0: design note + one senior-engineer consult;
  - cp1: additive project fields;
  - cp2: native `SurroundPanner.h` with TS-fixture parity;
  - cp3: engine surround master with the stereo path kept bit-identical, plus the automation lanes;
  - cp4: Inspector panner UI, help page, COVERAGE, harness shots.
  The whole feature stays dark behind MM_SURROUND=1 until cp4 passes.

## Manager: delete
none
