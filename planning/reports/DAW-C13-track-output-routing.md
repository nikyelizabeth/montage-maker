Task: DAW-C13-track-output-routing · Result: partial

Changes:
- `src/shared/music/model.ts`: new `MusicOutput { to, matrix: RoutingMatrix }` stored as optional `track.output` (absent = master, stereo default). `to` is "master", a group bus or an aux return; audio, bus and aux tracks have outputs, folders do not. New command `setOutput` (matrix defaults to `defaultRouting(2.0, 2.0)`; undo label "Change output"). Refused: loops, self, folder/audio/unknown targets, bad matrix (parsed with C1 `parseRoutingMatrix`). Same rules enforced when a file is read (a stored loop makes the section `corrupt`). Removing a bus/return drops outputs that pointed at it (back to master). New `outputChain`. Unknown keys inside `output` survive.
- `src/shared/music/mixer.ts`: `trackOutput` (resolved output with the default) and `mixOrder` (sources before the buses they feed).
- `src/renderer/src/components/music/Mixer.tsx`: output select on audio/group/return strips (Master + valid buses/returns; targets that would make a loop are not offered), one undo step per change.
- `test/musicOutputRouting.test.ts` (new, 6 tests): default maps (stereo identity, mono to stereo), setOutput storage, loop/bad-target/bad-matrix refusal, loop in a loaded file is corrupt, bus removal, JSON save/reload with unknown key kept, mix order.

Commits:
- `e71c332` 1.6.6 DAW: DAW-C13-track-output-routing (partial) ...

Checks:
- `npm run typecheck`: pass.
- `musicOutputRouting`, `musicMixer`, `musicModel`, `channelLayout` tests: 44 pass, 0 fail.
- `npm run test:native`: 39 pass, 0 fail.
- Full `npm test` and `npm run build` not run (not the last commit of a stage).

Agent findings: none consulted.

Deviations / open questions:
- NOT DONE: "engine graph follows it". The native service (`parseGraph` in Main.cpp) and `audioGraph.ts` have no bus, aux or send concept; every track still sums into master. Adding `out` to the graph needs C++ bus mixing plus the matching `audioProtocol`/validator change (and the C7 sends and folder gain are in the same gap). `mixOrder` and `trackOutput` are ready for that step. Until then, a track routed to a bus is stored and shown but still plays straight to master.
- Matrix channel counts are not limited to stereo in validation (any C1-valid matrix), so surround needs no migration; the UI only writes the 2.0→2.0 default.
- Aux returns can output to a bus, another return, or master (loops refused). Sends (C7) and outputs are independent.
- HANDOFF/CHECKLIST not updated (step incomplete). Pre-existing `styles.css` edit left uncommitted; no CSS added (select is unstyled).

In-app checks: none (task says no by-eye checks for the owner).

Manual checks needed: none requested.
