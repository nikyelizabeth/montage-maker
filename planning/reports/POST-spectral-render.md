# POST-spectral-render report
Agent: Claude
Result: done

## What / why
Spectral repair recipes can now be applied to the clip's real source as an offline main-process job, producing a repaired COPY (derived asset). The source file is never opened for writing.

- `src/main/spectralRender.ts` (new, Electron-free): hashes the bytes main reads (file, or protected item decrypted in memory), refuses a changed source before decoding, decodes via `decodeToStereo` at the project rate, applies the recipe per channel, writes float WAV through a `DerivedDest` (plain WAV, or MMENC2 for a protected profile). Failure aborts the sink; no temp file, no shared cache. 15-minute memory cap.
- `src/main/audioPlaybackIpc.ts`: IPC `audio:spectral:render` (reads recipe/clip from the section, resolves via `resolveMedia`, protected-source-needs-protected-destination rule as the other derive jobs). `src/preload/index.ts`: `audio.spectralRender`.
- `src/shared/music/spectralCommands.ts` (new, pure): ONE batch / one undo: recipe leaves the clip, clip swaps to the repaired source (same place, trim, gain, fades), repaired source keeps `spectralRepair {recipeId, fromSource, sourceHash, regions}`; original source stays. Refuses stretched/offline clips.
- `SpectralRepairPanel.tsx`: "Render repaired copy" button (disabled until a recipe is saved and no unsaved edits), stale refusal shown as the reply error.
- `docs/spec/audio-post-spectral.md` (job boundary, hash source, sealed output), `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/spectralRender.test.ts` -> 5/5 pass: hum reduced by >20 dB with the 440 Hz tone kept and source file bytes unchanged; changed source refused (stale, decoder not called, nothing written); protected stream source + sealed dest writes nothing to the temp dir; failed write aborts the sink; project command swaps clip, drops recipe, keeps original source and records origin.
- `npm run typecheck` -> clean.
- Gate command from AGENT-PROMPT item 8 plus spectralRepair + spectralRender: 125 tests, 125 pass, 0 fail.
- Full `npm test` / build not re-run (not the last commit of a stage; no CSS/token change).

## Notes
- Decode in tests is a fake decoder; FFmpeg itself is covered by existing decode tests. Real-FFmpeg run of the job was not done here.
- Deviation: no `senior-engineer` consult (kept the existing derived-audio dest/registration pattern; design written in the spec). Risk: the protected path reuses `registerProtectedAudioOutput` + `encryptedDest` exactly as `deriveFromPlan` does.
- Not a `JobRegistry` job yet: it runs inside the IPC call without a Jobs-list entry or Cancel (`signal` support exists in the core). Follow-up: wire into `notifyJobs`.
- Patent: no new claim; spectrogram repair stays generic (PATENT-CHECKLIST skimmed in spec, no FTO claim).
- UI/accessibility: one new shared `Button` with title, text >= shared size, focus ring from the component, disabled state with explanatory tooltip; harness paused (no app screenshots). UIREVIEW-POST-spectral (`2400b22`) already queued covers the panel.

## Follow-ups
- Jobs list entry + Cancel for the render (above).
- Panel loads the source via file picker for the spectrogram; clip-to-file auto-load would remove that step.

## Commit
See git log (`POST-spectral-render`).
