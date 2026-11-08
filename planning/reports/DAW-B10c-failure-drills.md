Task: DAW-B10c-failure-drills · Result: done

See planning/REPORT.md at the time of writing; summary:

- Commit b0d0179. Added `test/musicDrills.test.ts` (4 pure drills: corrupt section, newer version, autosave recovery, device unplugged decision) and `test/native/musicDrillsNative.test.ts` (4 drills against the real service: kill during playback, lock during playback, lock during clip streaming, lock during protected render).
- Bug found and fixed in `src/main/audioPump.ts`: after a service restart the graph was rebuilt before the clips were re-streamed and never re-sent, so playback stayed silent. `ClipPump.onRestreamed` now triggers `engine.rebuild()`.
- Checks: typecheck pass; new drills 8/8; protected-media temp scan re-run (audioBusyProtectedNative 2/2, audioRenderNative 10/10, audioProtected, musicJourney1) pass. Full npm test/build deferred to B10d.
- Open: live-engine mix differs between first and second pass; FileHandle GC warning on lock during streaming; confirm render-fails-on-lock is the intended rule; flag still off.
