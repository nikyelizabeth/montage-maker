# R14-modulation-video-b — report
Agent: claude-opus
Result: done (cp1–cp4). Whole-picture target only; single video layers moved to follow-up planning/queue/0200a4bb-R14-modulation-video-c-layers.md. UI review already queued (planning/queue/0200a4b1-UIREVIEW-R14-modulation-video-b.md).

## Journey status
Music Video: a modulator of the song can now move the whole picture (opacity, size, position, rotation, brightness, contrast, saturation, blur) in Preview and in the exported file, behind Labs `labs.pictureModulation`. No existing journey stage changed: with no bindings (every current project) the Preview, the export graph and the picture cache key are exactly as before (`withPictureModulation` returns the plan unchanged; the Preview pass returns early).

## What / why
- **cp1 `setVisualModulation`** (src/shared/music/model.ts): one command, one undo step ("Modulate picture" / "Change picture modulation" / "Remove picture modulation"), validated with `visualModulationProblem`, empty list removes the key, unknown fields kept, stores a copy. The validator and stored shape moved to a light `visualModulationModel.ts` (same split as `modulationModel.ts`) so model.ts does not import the modulation engine; `visualModulation.ts` re-exports them and adds `putVisualBinding` / `removeVisualBinding`. One-line family entry in `musicModelComplexityHelpers.ts`.
- **cp2 Preview + export** — new `src/shared/music/visualModTrack.ts`: `pictureModulation(section, fps, frames)` samples `prepareVisualModulation(...).at(frame)` on every output frame and thins it into keyframes (linear; blur as hold keys) within `VISUAL_MOD_TOLERANCE` (below one 8-bit level for opacity/colour, 0.001 frame width for position, 0.1° rotation, 0.1 px blur). Preview and export read THESE keys:
  - Export (`src/main/visualModExport.ts`, called once in `render.ts` renderBatch for batch 0): the chain is appended to the output-time overlay graph after overlays and texts: `eq` (brightness/contrast/saturation, `eval=frame`, kfExpr in `t`), `sendcmd` + `gblur` for blur, then `visualChain` (the clip keyframe transform: perspective + opacity blend over black). Every compose path that lays overlays (single scene, shared outputs, joined scenes) applies it; the picture cache key is built from that graph, so it changes with the keys. HDR keeps 10-bit.
  - Preview (`src/renderer/src/preview/visualModPreview.ts`, one call in `engine.render` after texts): redraws the finished canvas with the same values (canvas filter for colour/blur, transform + alpha over black). Keys are cached per project.music / fps / duration.
  - Video-only projects: no music section → no keys, nothing started (the keys are pure project data; no audio service, no IPC).
- **cp3 UI** — `src/renderer/src/components/music/modulatePicture.tsx` inside each Modulation card when the dialog is opened from the Music Video song mix and the Labs flag is on. Rows reuse the parameter-row layout (`mod-target`: name, Depth, Response, Remove) and the boxed `Notice`; picker "Modulate picture" lists the settings not yet used. Notices: single layer not drawn yet, audio follower (replaces the picker), switched off / removed modulator (from the evaluation report), empty song. Ctrl K `music.modulatePicture` ("Modulate picture…", needs Music Video + Labs; opens the dialog). Labs flag `labs.pictureModulation` (default off). Held back from the automation API like `music.modulation`.
- **cp4 Help** — docs/help/music-video/music-driven-visuals.md rewritten (use, ranges table, shortcuts, limits), 3 real shots, COVERAGE row "present / tested", OFFLINE-INDEX + music-video/README rows, offline help regenerated.

## Commits
- bc58483ed cp1 setVisualModulation command
- 0491bfd4d cp2 Preview + export apply whole-picture modulation; parity test
- c52b6003c cp3 Labs Modulate picture UI + Ctrl K; harness + shots
- (this commit) cp4 help page, COVERAGE/OFFLINE-INDEX, automation hold, test fixes, follow-ups, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts`: tests 11, pass 11, fail 0 (new: setVisualModulation one validated command, named undo, empty list removes key, unknown data kept, copy stored).
- `test/modulationVideoParity.test.ts`: tests 7, pass 7, fail 0 — thinning within tolerance; preview value == export expression value on 200 frames for all 9 properties incl. 6 s past the song end (|diff| ≤ 1e-4) and within tolerance of the raw modulator; export apply point with/without overlays + HDR format; preview keys == export keys; Ctrl K visibility (flag off / Music / Video hidden); **real FFmpeg render**: beat 0 frame mean > 100 (visible), beat 1 frame mean < 5 (faded to black).
- `test/musicModelComplexityHelpers.test.ts` 6/6; command/registry tests (`uiReachability`, `shortcutSnapshot`, `commands`, `studioNav`, `commandSearch`, `commandBindingsMenu`, `inputPresets`) 68/68 after fixture updates; `automation.test.ts`, `checkRegistry.test.ts`, `mixerFaderLayout.test.ts` 38/38.
- Full suite (once, before the last commit): `ℹ tests 6080`, `ℹ pass 6070`, `ℹ fail 0`, `ℹ skipped 10`. (First full run had 3 failures — automation allow-list snapshot, check tag format, MixerPanel source assertion — all fixed and re-run.)
- `npm run typecheck`: clean. `npm run build`: ok. `npm run lint:boundaries`: "ratchet ok" (pre-existing WARN lines only). `npm run docs:map`: regenerated (2601 files). `npm run ui:inventory`: "no missing menu items or shortcuts".

## In-app (planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs)
- 1366x768: 24/24 passAll. 1440x900: 24/24 passAll. Checks: Music Video full mixer; Labs off → no picture section on any card; Labs on → section on all 3 cards; step card rows "Picture · Opacity" (plays) and "Layer p1 · Size" (single-layer notice); switched-off LFO row notice; follower notice instead of picker; choosing Saturation adds "Picture · Saturation"; dialog inside the window, rows inside cards, no sideways scroll in mirage, studio, hardware, light, gray, pink, hc at 100 % and 150 %; Ctrl K finds "Modulate picture…" and opens Modulation.
- Shots: planning/app/shots/r14-modulation-video-<theme>[-150]-<size>.png (28) + ctrlk-mirage (2). Read myself: mirage-1366x768 and light-150-1440x900 — picture rows align with the parameter rows (Depth | Response | Remove), notice boxed like the existing target notices, no clipping at 150 %.
- There is no board for this screen (UIREVIEW judges against the EP-2 dialog and ux-guidelines).

## Decisions (Codex decision, safest in-scope option)
- **Whole picture first.** Single-layer bindings are validated and stored but not drawn; their row says so. Lanes need a second apply point per scene (sceneGraph + paintShot) with scene time offsets and composite cache keys → follow-up 0200a4bb.
- **Parity by shared keys.** Preview and export both evaluate the same thinned keyframes (the K1 kfExpr mechanism) instead of each sampling the modulator, so they cannot drift; thinning error is bounded by VISUAL_MOD_TOLERANCE and tested.
- **Blur** cannot be a per-frame expression in FFmpeg (gblur has no `t`), so it is a hold track driven by inline `sendcmd` (no side file, no second process) — 0.1 px steps, documented.
- **Colour in Preview** uses canvas filters (brightness is multiplicative there, additive in FFmpeg `eq`): values are equal, pixels can differ slightly — same approach as the existing looks' CSS preview; documented in help.
- **Batch 0 only** (the edited timeline), like the music mix.
- **Automation API:** `music.modulatePicture` is held like `music.modulation` (not exposed) rather than added to the reviewed allow-list.
- **UI location:** components/music/modulatePicture.tsx (a new components/combined/ folder would be outside the renderer layer folders and break lint:boundaries, as the stray musicVideo/ folder did).
- Files touched outside the literal Owns list, each a one-line registration needed by the task's own checkpoints: musicModelComplexityHelpers.ts (op family), flags.ts (Labs flag), commands.ts / commandOrganisation.ts / App.tsx (Ctrl K command + context), Mixer.tsx / MixerPanel.tsx / modulationPanel.tsx (open the dialog with the picture section), automation/commandMeta.ts (hold), docs/spec command map, test fixtures.

## Found (pre-existing, not this task's code)
- **The bundled FFmpeg refuses `-filter_complex_script`** ("Unrecognized option 'filter_complex_script'"). src/main/ffmpeg.ts:61, sealedOutput.ts:114 and scratch.ts:270 use it for graphs over 24 000 characters, so such exports fail today. FFmpeg 7+ form is `-/filter_complex <file>` (verified working in the parity test). Follow-up **planning/queue/0200a4ba-FIX-ffmpeg-graph-file-option.md** (sonnet; touches sealed paths). Picture modulation with fast LFOs on geometry over a long song produces long graphs, so the fix matters for this feature too.

## Follow-ups
- planning/queue/0200a4ba-FIX-ffmpeg-graph-file-option.md (new)
- planning/queue/0200a4bb-R14-modulation-video-c-layers.md (new: single lanes in Preview + export + UI)
- planning/queue/0200a4b1-UIREVIEW-R14-modulation-video-b.md (already queued)

## Deviations / not done
- UI-FEATURE-INVENTORY.md (planning/reports) has unrelated uncommitted edits from another session; not touched here. The registry inventory fixture (test/fixtures/ui-feature-inventory.json) is regenerated and includes the new command.
- Dirty on entry and not committed (not this task's): many planning/app/shots/*, planning/queue*/ deletions, planning/reports/*, planning/app/checks/ux-export-versions.mjs, untracked Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/.
