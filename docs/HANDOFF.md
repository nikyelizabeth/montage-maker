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
- A3: transitions (`src/shared/montage/txmath.ts`, export graphs `src/main/txgraph.ts`, preview pass `src/renderer/src/preview/transitiongl.ts`).
  - Ten kinds: Hard cut, Cross-dissolve, Fade through colour, plus seven shaped kinds: Spiral, Pulse zoom, Radial wipe, Breathe, Tunnel, Luma wipe, Inverse luma wipe. Shaped kinds have direction (clockwise or anticlockwise, where it applies), intensity and softness; help text marks which ones are this app's own interpretation.
  - Each shaped kind is written once: a mask (how much of the incoming picture shows at each pixel) and a zoom for each side. From that one definition come the FFmpeg expression, the GLSL and the JavaScript, and a test checks that all three agree.
  - Export: masks that vary across the picture are generated as grey frames and piped to FFmpeg. Joins with the same style, size and length share one generation, held in memory up to 256 MB, and generation yields between frames. Luma masks come from the outgoing picture's brightness inside FFmpeg; masks that are the same everywhere are a blend. Zooms use scale + crop per frame. Dissolve and fade cache keys are unchanged; shaped kinds add their settings to the key.
  - Preview: a WebGL2 pass using the same math, with the mask mirrored for flipped panels. Without WebGL2 a crossfade stands in.
  - Pools, weights, every-Nth, probability and no-repeat come from the A1 rule model; clip overrides use "Transition in" in the clip inspector. A transition longer than its clips allow plays as a cut, and nothing moves in time.
  - Transition settings (length, colour, direction, intensity, softness) appear in the clip and project transition controls as each kind needs them.
  - Timeline: clicking a transition mark (without dragging) selects the clip it leads into, so its "Transition in" can be edited; clicking a scene transition selects the incoming scene. Dragging still trims.
- A4: overlay presets (`src/shared/montage/overlayPresets.ts`), placement and masks (`src/shared/montage/layers.ts`), export (`src/main/overlays.ts`), preset frames from the hidden drawing window (`src/main/textRender.ts`, `src/renderer/src/text/worker.ts`).
  - Eleven presets drawn by the app (no outside pictures or footage): Hearts, Spirals, Colors, Hypnotique, 5D, Rainbow, Twist, Circles, Color Rain, Old VHS, Subtle Lens Flares. Help text marks Hypnotique, 5D and Twist as this app's own interpretation. Settings: colour (where it applies), intensity, speed, Vary (seed). One loop is 4 s at speed 1.
  - The same drawing code runs in the preview (live, per layer) and for the export, where the hidden window draws one loop into a lossless PNG clip with transparency, kept in the render cache (it counts toward the cache cap and is reused while the look and size stay the same). Loops run on the montage's clock, so a clip is opened once however many layers use it.
  - Layers can show on the whole frame, one panel, or one clip ("Shows on: this clip"): a clip layer follows its clip through moves and trims, is cut to its panel and ends with it.
  - Blend modes: normal, screen, multiply, add, overlay. Export blends in RGB and lays the result back through the layer's transparency; preview uses the canvas's own modes.
  - Overlay rules ("Repeated inside panels" in the Overlays card; project scope for now): a preset, a layered stack, a random pick or a cycle, with weights, every Nth clip, chance, one pick per clip or per scene, and no immediate repeats. They follow the A1 scopes (Replace / Add / Off) and keep their picks like filters do. Clips override them with "Inside the panel" in the clip inspector.
  - "Mask whole-frame overlays over this clip" cuts the clip's panel out of whole-frame layers while it shows (export: transparent box; preview: clip path).
  - The clip inspector lists every overlay showing over a single selected clip, top first, with where it comes from and whether it is masked.
- A5: effect controls (`src/renderer/src/components/EffectsPanel.tsx`, `EffectRules.tsx`, `EffectSample.tsx`), export overlay merging (`src/main/overlayMerge.ts`), estimator cost terms.
  - One "Effects" section replaces the old Transitions and Filters sections. Advanced has a scope bar (Whole montage / Scene / Panel in a scene); Quick shows compact cards for the montage filter, clip transition and (with several scenes) scene transition.
  - Each category is a card with a badge saying where the effective value comes from ("Set here", "From project / scene / panel", "Mixed") and Inherit / Override / Off / Reset; at montage scope it is On / Off. Switching to Inherit or Off keeps the overridden value, so switching back restores it.
  - Filter rules: single, stack, random, cycle; weighted look pools; every Nth / chance; per clip, scene or interval; no repeats; Add to inherited; built-in looks (Vintage, Punchy, Noir, Warm glow, Cold glitch) and saved looks (kept in settings). Flashing has a warning, its interval, and a separate "Show flashing in the preview" switch (off by default).
  - Transition rules: single / random / cycle with weights, every Nth, chance, no repeats. Overlay rules use the same card at every scope.
  - Scene and panel scopes: the scene follows the selection or the playhead; panels can be linked with the same-numbered panel of every scene (or one other panel), and edits apply to all linked panels; Reshuffle per scope.
  - Clip inspector: three scope cards (filters, transition into the clip, overlays inside the panel) for one or many selected clips, with Mixed shown when they differ; "Apply to all occurrences of this source" copies a clip's effects, flip and crop to every use of the same file as one undo step.
  - Samples: a small canvas drawn only while open, at the real look: filters split original/filtered (WebGL, CSS fallback), transitions animated at their real length, overlay presets live.
  - Export: preset layers that differ only in when they show are one FFmpeg chain enabled at each of their times, and layers blending the same way that don't touch are drawn on one transparent canvas and blended once. Neither ever changes what is on top. The estimator counts merged chains and blended pixels per blend mode, and filter, shaped-transition and mask costs where they run.
  - Jobs no longer report "Resumed" just because checking thousands of inputs took a while.
- A6: display titles (`src/shared/titles.ts`, `src/renderer/src/store/titles.ts`, `components/TitleEdit.tsx`, `ContextMenu.tsx`, `TitlesDialog.tsx`).
  - Titles on media files and audio tracks (shown wherever the file is used in the project) and on single uses: a timeline clip or a piece of music. What shows: the use's title, else the file's title, else a future Library title (a reserved argument of `displayTitle`), else the file name. File names and paths are kept separately and never change.
  - Where: inline rename (double-click or ✎) on library cards and audio tracks; "Title of this clip / of the file" in the clip inspector and the music piece fields; right-click on a timeline clip or music piece (title this use or every selected clip, rename the file in this project, clear, select every use); after adding files, a bar offers "Give them titles…" for the new files.
  - Timeline labels and tooltips, layer names, mixer track names and Convert cards use the shown title; tooltips also give the file. Library search matches titles as well as paths.
  - Each rename is one undo step (the added-files dialog is one step for all of them). Titles are saved in the project, so they are encrypted with it when encryption is on.
  - Titles are not part of cache keys or `recipeHash`, and the export job id hashes the project without titles, so renaming never invalidates segments or makes an export look new.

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
- A3: typecheck clean, 112/112 tests (8 new in `test/transitions.test.ts`: the three forms agree, masks rise from 0 to 1 and zooms start and end at 1, radial direction and luma ordering, frame mathematics, export graph routes and cache keys, shared mask frames, clamping, a weighted no-repeat every-2nd pool), build succeeds.
  - FFmpeg ran all 11 harness configurations (320×180, 16 frames, 0.14–0.29 s each); a contact sheet showed every kind as intended.
  - Preview (WebGL) vs FFmpeg at three points in each transition, error in levels of 255: luma mean ≤ 1.3 and 99th percentile ≤ 10.5 for all; RGB mean ≤ 2.3 for wipes and spirals, up to 5.3 for zoom kinds (the export's 4:2:0 colour at moved edges). A horizontally flipped spiral matches exactly as well as an unflipped one.
  - End-to-end export of a two-scene test project (cycling clip pool, four clip overrides, pulse zoom between scenes): done, 24 segments; after changing overrides 16/18 reused. Preview vs export per quadrant inside transitions: RGB 1.3–3.4, except the incoming side of the scene pulse zoom (3.4–6.8, fine detail under zoom) and tunnel (about 2.7). Side-by-side frames showed the radial wipe, tunnel and pulse zoom the same in both.
  - A full-frame 1080p spiral (1 s) export with the async shared mask input: done, 7 of 20 segments new; preview vs export RGB 2.1–2.8 per quadrant.
  - Mask generation in Node at 1920×1080: spiral 133 ms per frame, radial wipe 89, tunnel 96 (a 0.6 s spiral is about 2.4 s once per style per export; quarter panels are 4× cheaper).
  - Fallback: with the GL pass disabled in the app, a radial wipe showed as a crossfade.
  - In the app, clicking each of three panel transition marks selected the incoming clip, whose "Transition in" showed Spiral, Breathe (overrides) and "Default (inherited)" for the pooled radial wipe.
- A4: typecheck clean, 117/117 tests (5 new in `test/overlays.test.ts`: every preset draws, is deterministic, moves, and for the eight with a fixed structure the drawing just before the loop end matches the first; a clip layer follows moves and trims and goes with its clip; weighted random, no repeat, every 2nd, Replace / Add / Off, picks kept across an unrelated edit; one pick per scene; rule layers per panel and whole-frame masks; the effective-layer list), build succeeds.
  - End-to-end export of a 1080p test project (4 panels, one mirrored): whole-frame Old VHS in screen, Hearts on one clip, Lens Flares added on panel 3, a Colors wash in multiply for the second half, a project rule picking Circles / Spirals / Twist for every 2nd clip, one clip masking whole-frame overlays. Done; 6 preset clips drawn and cached.
  - Preview vs export at frames 30, 100, 165 and 255, error in levels of 255 per quadrant: RGB 1.4–3.1, luma 0.7–4.0 (the 3–4 is the panel with a video clip, as in earlier stages).
  - Checked by eye and by pixel: the masked clip shows no VHS while its mirror panel does; the multiply wash tints whites (253 → about 201/201/239) identically in both; Hearts disappear with their clip.
  - Preset clip format: QuickTime Animation made the 1080p VHS loop 868 MB (canvas gradients are dithered, which run-length coding cannot shrink); PNG frames make it 249 MB and decode about twice as fast. All six clips: about 960 MB → 301 MB. The export with PNG clips was pixel-identical to the one with Animation clips. Re-exports reuse the clips (about 17 s for this 10 s project with all segments cached).
  - Loop continuity in the drawn clips, all eleven presets at 720p: the change from the last frame back to the first is no larger than each preset's largest frame-to-frame change and close to its median (for example 6.82 against a median of 6.81, 14.04 against 14.11). Old VHS is near 0 at the wrap because its band is off screen there, and so are the steps either side.
  - After moving loops to the montage clock (one input per preset clip, split to its layers), preview and export still matched at all four frames (RGB 1.4–3.1).
  - In the app: the Overlays card lists the presets with blend and target tags; the clip inspector showed "VHS · whole frame · masked over this panel" and "Circles · repeated in panels" for the masked clip; choosing Hearts under "Inside the panel" replaced Circles in the list and in the preview.
- A5: typecheck clean (also with unused-code checks), 125/125 tests (new: `putScope` keep/reset, panel linking across scenes, clip rules through `setClipFields`, effects in the estimate, and four in `test/overlayMerge.test.ts`: merging by key, stacking kept, blend groups, which layers can merge), build succeeds.
  - In the app (dev build, isolated data): Quick compact cards; filter sample (sepia on the right half); spiral transition sample animating; scene badges; a panel override inverting panel 1 and its mirror; Inherit → Override → Off → Override → Reset giving the right states each time; a single clip showing "From project", a duplicate plus Select matching showing Mixed, and after "Apply to all occurrences" both showing "Set here / Inverted colors"; flashing off by default with its warning, the preview switch working.
  - Performance with 5,000 media, 64 panels, 5,646 clips (`a5-perf` test project: random filter, transition and overlay rules everywhere): load 328 ms; effect edits 141–217 ms from click to paint; selecting a clip 50 ms; switching to Whole montage 91 ms; Override on all clips 554 ms, Reset 437 ms.
  - Export of that project (47.7 s, 1280×720, 30 fps, outputs in the disposable folder only): preparing 13,708 segments took 459 s (estimated 893). Compose then never got going: one chain per rule layer made a 1.3 MB graph of about 19,000 filters (2,858 overlays, 1,923 blends), with no frame after several minutes; the job was cancelled.
    - Merging chains by key: 192 overlays, 128 blends, about 1,350 filters; compose 374 s.
    - Blend groups as well: compose 68 s, then 72 s on a rerun (11 s with the overlay rule off). A synthetic graph of the same shape: 195 → 25 ms per frame; the canvas result matched one-blend-per-layer to within 1 level (PSNR 66 dB). A frame of the real export looked the same before and after.
    - Estimate from built-in rates only (no records), after recalibrating the per-chain rate from these runs: 75 s total / 56 s compose against 95 s / 72 s actual.
  - A false "Resumed" note seen during the first run did not appear after the fix.
- A6: typecheck clean (also with unused-code checks), 128/128 tests (3 new in `test/titles.test.ts`: display order and title cleaning; search by title; clip titles kept through split, duplicate and effect resolution, `recipeHash` unchanged by titles, and `untitled()` removing every title), build succeeds.
  - In the app (dev build, isolated data, disposable test project): renaming a library card changed its card and both timeline uses; search found it by title; right-click on a clip → "Title this clip…" titled that use only, and the inspector then showed both fields; a file title set in the inspector did not override the clip's own title; undo and redo stepped through each change; right-click on music renamed the track (audio panel too) and titled the piece, after which "Clear this piece's title" appeared; adding two copied sample files showed the bar, its dialog titled both, and one undo removed both.
  - Saved and reopened: titles and original file names both in the file; on reopen all titles showed and the project was not marked changed.

## Unresolved issues
- Batch videos after the first derive their picks from seed + batch number (deterministic) rather than storing them.
- The spec lists nine filters plus None (the plan said ten); nine were built.
- Preview approximates contrast + sharpen and chromatic edges (numbers above). The CSS fallback when WebGL2 is unavailable was not tested.
- Reuse of segments cached before A2 is argued from unchanged FFmpeg strings and keys, not tested against an old cache.
- Composition effects cannot flash. The per-frame cost of flashing on long clips was not measured.
- Cycling transition rules restart in each panel lane, so panels cycle in step rather than continuing one shared sequence.
- Zoom transitions differ from the preview by up to 5 RGB levels on average at moved edges, because the export stores colour at half resolution (4:2:0).
- Colour applies only to Fade through colour. Mask generation runs in the main process (yielding between frames); a 4K spiral would cost about 0.5 s per frame once per style per export (estimated from 1080p, not measured). Not measured in a very long project with many distinct transition styles.
- The forward luma wipe was checked in the harness and unit tests but not compared frame by frame in an end-to-end export.
- Rule pools hold presets only, not your own overlay files.
- Rule overlays and clip masks don't carry into mirror panels (the mirror shows the whole-frame layers unmasked and no rule overlay).
- A full-frame 1080p Old VHS loop is still about 250 MB in the cache (4K about four times that, estimated); the cache cap removes old clips first.
- Blend modes differ slightly from the preview where colours are extreme (the export blends after 4:2:0 conversion of the picture beneath). Not measured separately from the figures above.
- The preview draws presets live rather than from the cached clip; on slow machines a full-frame preset at full preview size may cost frame rate (not measured).
- Rule overlays in the 64-panel stress project still cost about 40 ms per frame in the export (compose 68–72 s against 11 s without them). Drawing them into the panel streams before layout would be cheaper; not attempted.
- The model's built-in estimate was about 20% low for that export; after one export, records correct it. Earlier history records were made against other rates and are dropped (`ESTIMATE_RATES` 3).
- Effect samples: the CSS fallback (no WebGL2) was not tested; an overlay pool's sample shows its first preset only.
- Each effect card has an (i) help tip; the help text was reviewed in the code, not with a user.
- Effect editing was timed in the dev build with the test harness, not on a slower machine.
- Titles live in each project; there is no shared Library title yet (Phase C). Convert lists files from its own scan, so it shows file names unless the item carries a title.
- The added-files bar appears together with the existing "Add new items to panels" dialog; the bar stays until dismissed, so titles can be given after placing the files.
- Library search filters media cards; the audio track list is not filtered by search.
- That export output is unchanged by titles is argued from the hashes (unit tests), not by re-exporting after a rename.

## Next steps
- A7 mixer and EQ, then A8–A11, then B1 verification matrix and B2 packaging (STOP after B2).
