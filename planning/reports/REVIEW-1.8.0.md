# REVIEW-1.8.0

Agent: Claude
Result: done

## What
Independent review of Advanced timeline part 1, first slice (SF-1 speed ramps, ST-3 boomerang, J/L drag, sequence tabs, help), covering the commits from `0307c9234` (TL-retime-map) to `cb5335113`. Security first, then parity, then compatibility. Static review of the diffs in `speed.ts`, `segmentGraph.ts`, `migrate.ts`, `model.ts`, `edit.ts`, `generate.ts`, `commandMeta.ts` and `exposed-commands.json`, plus the targeted tests and typecheck.

The earlier "Result: waiting" version of this report is replaced. Its dependencies have now landed.

## Verdict: no critical or high findings. No FIX task needed.

| # | Area | Finding | Severity |
|---|------|---------|----------|
| 1 | Filtergraph injection | `rampSetptsExpr` builds the expression only from numbers that passed `cleanRamp` (finite, clamped speed, at most 32 keys), formatted with `toFixed`. `boomerangChain` uses `Math.round` results. No stored string reaches the filtergraph. The only raw interpolation is `b${clip.boomerang}` in the cache key, which is not a filter. | none (OK) |
| 2 | Preview/export parity | Ramp: `rampSetptsExpr` is the inverse of `rampSourceAt`; `rampRender.test.ts` checks it against `rampOutputAt`. Boomerang: `boomerang.test.ts` shows the export chain ping-pongs the same source frames as `remapTime`. Reverse + ramp is tested. `REMAP_VERSION` is bumped to 2 and the cache key carries both ramp and boomerang. | none (OK) |
| 3 | Project format | Additive only. New optional fields `ClipInstance.ramp` and `.boomerang`. `speed-ramp` is registered in `KNOWN_FEATURES` and stamped only when a valid ramp exists. Invalid or junk ramps are repaired or dropped by `normalizeSpeeds`. No destructive migration. | none (OK) |
| 4 | Boomerang has no own `requires` feature | A boomerang stamps the existing `speed` feature, which older builds already know. An older build therefore opens the project without warning and plays forward, as documented. If that older build keeps unknown clip fields on save, nothing is lost; I did not verify this. Ramps do not have the problem because they have their own feature. | low |
| 5 | `boomerang` is not clamped at load | `normalizeSpeeds` does not validate `boomerang`. `generate.ts` only passes values > 0, and `sourceSpan` caps the export at `MAX_REVERSE_SOURCE` (20 s). `remapTime` (preview) has no 20 s cap when the natural duration is unknown, so a hand-edited project could make preview and export differ. It cannot crash or inject. UI paths are refused beyond 20 s by `boomerangRefusal`. | low |
| 6 | Automation | `docs/automation/exposed-commands.json` is unchanged. `commandMeta.ts` adds `timeline.(next|prev|new)Sequence` to the held list, so those commands are not exposed. | none (OK) |
| 7 | RT audio and protected media | No `src/main/audio`, native or key-handling files changed in the TL commits. Ramped, boomerang, freeze and reverse clips are silent by policy, so no new audio path exists. The export graph still reads only through the existing media-access path. No new temp files, network calls or dependencies (no `package.json` changes). | none (OK) |
| 8 | GPL / licences | No new dependencies and no remap library. Ramp timing is hand-written `setpts` and `fps`. | none (OK) |
| 9 | Shortcut editor | `commands.ts` and `commandOrganisation.ts` were only extended (sequence commands). The shortcut snapshot test is part of the full suite, which this review did not run (see Tests). | none |
| 10 | Help honesty | The help pages and tutorial summary state that optical flow and multicam are not covered. The ramp and boomerang pages describe the silent-audio policy as implemented. Content checked by summary only. | none |

## Scope confirmations
- Optical flow is still deferred. Speed ramps use nearest-source-frame timing, documented in `speed.ts`.
- Multicam is dark. The only "multicam" strings in `src` are Music Video take names (`musicVideo/*`), not a timeline feature. Compound clips resolve only through the existing `flattenCompounds`.
- Items in 90-DEFERRED still out: optical flow, 64-angle multicam, magnetic mode, precision editor, roles/lanes, 3D titles. I did not find any of them implemented.
- Package version is 1.7.3; the PREP task must bump `package.json` and `package-lock.json` to 1.8.0.

## Tests (actual output)
- `npm run typecheck`: passed with no errors.
- `node --import ./test/ts-hooks.mjs --test test/boomerang.test.ts test/rampRender.test.ts test/speedRamp.test.ts test/speedRampMath.test.ts test/jl.test.ts test/migrateSpeedClamp.test.ts test/speed.test.ts test/clipSpeed.test.ts`: tests 46, pass 46, fail 0.
- Not run in this review: full `npm test`, build, harness. Those belong to the QA gate that follows.

## Not reviewed
- The `IN-offload`, `IN-sync` and captions commits that are also on develop are outside this task set (they belong to other releases' reviews).
- Preview-side UI code (`ClipInspector.tsx`, ramp editor) was reviewed only through the UIREVIEW reports and unit tests, not line by line.

## Follow-ups
None required before QA. Optional low-priority hardening (do not block the release): give boomerang its own `requires` stamp, and clamp `boomerang` in `normalizeSpeeds`.
