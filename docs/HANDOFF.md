# Session handoff

Updated at each stage commit. Spec: [spec/2026-10-30-editing-release-and-library.md](spec/2026-10-30-editing-release-and-library.md); checklist: [CHECKLIST.md](CHECKLIST.md).

## Where things are
- Branch `phase-a` (from `master` at `cbb0dcb`, the export-estimate work).
- Build channels: `MM_CHANNEL=stable` at build time makes the stable build; anything else is the development build.
  - Stable: data in `%APPDATA%\Montage Maker Stable`, work folder `%TEMP%\montage-maker-work-stable`, default output `Videos\Montage Maker`.
  - Development: `%APPDATA%\Montage Maker Dev`, `%TEMP%\montage-maker-work-dev`, `Videos\Montage Maker Dev`, window title "Montage Maker Dev".
  - The original `%APPDATA%\Montage Maker` folder is used by neither build.
  - `MONTAGE_USER_DATA` still overrides the data folder (tests).
- Test harness (outside the repo): `%TEMP%\mm-test` scripts; isolated data `%TEMP%\mm-big\cmp`; outputs only in `%TEMP%\mm-big\out-cmp`.

## Completed
- A0: spec saved, checklist, this handoff, channel identity.
- A1: effect scopes and stable randomization (`src/shared/montage/effects.ts`).
  - Scopes: project (`render.effects`), scene (`Scene.effects`), panel within a scene (`ScenePanel.effects`), clip (`ClipInstance.effects`). Each category (filter, clip transition, scene transition) is inherit / override / off at each level; filters can also append to what they inherit.
  - Every consumer (preview, timeline, export, audio events, cache keys) reads the resolved arrangement from `effectiveArrangement()`; clips carry their resolved `look` and transition.
  - Random and cycling rules save what they picked in `arrangement.fx.picks`, keyed by rule and by stable clip/scene ids. Saving, reopening, undo/redo and unrelated edits keep picks; only Reshuffle (project, scene, panel or selected clips) or editing the rule itself changes them.
  - Project format v4. v3 and older files migrate additively: baked clip filters and transitions become saved picks or clip overrides, so the output is unchanged.
- A2: filters (`src/shared/montage/filters.ts`, preview pass `src/renderer/src/preview/filtergl.ts`).
  - Nine filters plus None, as listed in the spec: contrast + sharpen, color boost, sepia, inverted colors, vignette, B&W high contrast, warm grade, cool grade, chromatic aberration. Each has a strength from 0 to 1; at full strength the original three produce exactly the old FFmpeg graphs, so their cached segments keep their keys.
  - Export builds FFmpeg filters; preview runs the same math in a WebGL2 pass (CSS filters only as a fallback). Filters apply to the picture at its shown size, never to letterbox bars or blurred backgrounds.
  - Single, stack, random and cycle rules come from the A1 resolver. Flashing (dynamic) mode is off by default: a rule can switch looks every N seconds or every frame inside a clip, with a per-clip seed; export and preview pick the same look per frame. Preview only flashes after "preview flashing" is turned on (`engine.setFlashing`), otherwise it shows the first look.
  - Composition effects: a `frame` filter category at project and scene scope applies to the whole composed scene (after panels, before overlays and text), in both export and preview.
  - Timeline clips show a filter mark and tooltip for flashing clips too.

## Verification log
- A0: typecheck clean, 93/93 tests, build succeeds. Development build launched: app name and window title "Montage Maker Dev"; the test override `MONTAGE_USER_DATA` still wins. The stable build's paths are checked in B2 (packaged).
- A1: typecheck clean, 99/99 tests (6 new in `test/effects.test.ts`: inheritance/off/append, mixed values, picks kept across save/reopen and edits, batch determinism, scoped reshuffle, transition rules, v3→v4 round trip), build succeeds.
  - Migration check on 14 plaintext v3 test projects (257 clips; encrypted files skipped): resolved filters and transitions identical to v3 for every clip.
  - Performance with 5,056 clips in 64 panels: first resolve 28–67 ms, storing picks 4–5 ms, resolve with saved picks 16–20 ms; edits that don't touch scenes or effect settings skip resolution entirely (memoized).
  - In the app (dev build, isolated data): a v2 demo project opened as v4 and previewed; switching to "Alternate filters" saved picks live; after save and restart the looks and picks were identical and the project was not marked changed.
- A2: typecheck clean, 104/104 tests (5 new in `test/filters.test.ts`: exact original graphs, every filter/strength has a graph and none at strength 0, chromatic scales with size, the FFmpeg flashing expression matches the preview index over 2,000 frames for three configurations, flashing/Off/Replace resolution with per-clip seeds, per-scene composition look), build succeeds.
  - All 18 filter/strength graphs, a stack and a flashing chain ran in FFmpeg.
  - Preview (WebGL) vs FFmpeg on a 320×180 test image, error in levels of 255 (mean / 99th percentile): most filters ≤ 0.83 mean; color boost 0.34 / 7; vignette at full strength 0.74 / 5; stack 2.61 / 8; contrast + sharpen at full strength 1.71 / 26 (sharpening approximated); chromatic 2.76 / 50 (colour-conversion noise at shifted edges).
  - End-to-end export of a test project (letterbox blur, random project filter pool, scene vignette, one clip flashing invert/cool every 0.25 s): 7 segments rendered. Export vs preview at 0.5 s per quadrant: mean error 4.1, 2.6, 15.8, 4.0; the 15.8 quadrant is a video panel whose no-effects baseline is already 7.3 (proxy colour differences that B&W contrast amplifies). Scene vignette corner brightness: export 182.0, preview 181.9.
  - Flashing timing: the first switch is on frame 5 in both preview and export (sequential decode). Re-export reused 7/7 cached segments.
  - Performance with 5,056 clips: first resolve 38.9 ms, storing picks 4.7 ms, resolve with saved picks 19.8 ms.

## Unresolved issues
- Batch videos after the first derive their picks from seed + batch number (deterministic) rather than storing them.
- Scene/panel effect scopes, panel linking and Reshuffle for scenes/panels exist in the model and store; their controls arrive with the effect UI (A5). Clip Reshuffle is in the clip inspector now.
- A2 filter strength, mode, flashing, composition effects and saved stacks have no full controls yet (A5); the existing filter dropdowns still work.
- The spec lists nine filters plus None (the plan said ten); nine were built.
- Preview approximates contrast + sharpen and chromatic edges (numbers above). The CSS fallback when WebGL2 is unavailable was not tested.
- Reuse of segments cached before A2 is argued from unchanged FFmpeg strings and keys, not tested against an old cache.
- Composition effects cannot flash. The per-frame cost of flashing on long clips was not measured.

## Next steps
- A3 transitions.
