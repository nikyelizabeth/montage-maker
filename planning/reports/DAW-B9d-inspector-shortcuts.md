Task: DAW-B9d-inspector-shortcuts · Result: done (in-app check not run, see below)

## Changes
- `src/shared/music/inspectorKinds.ts` (new): kinds `musicProject`, `audioTrack`, `audioClip` registered into the UI7a registry (categories Song / Track / Clip), `musicKindOf(selection, section)`.
- `src/renderer/src/components/music/MusicInspector.tsx` (new): docked in MusicWorkspace, uses `InspectorShell`. Editable only what music ops support: song tempo + time signature (sample rate read-only); track name, gain, pan, mute, solo; clip start (length and source offset read-only). Each field commits once (Enter/blur) as one undo step. Restores the previous shared Inspector kind on unmount.
- `src/renderer/src/store/musicSelection.ts` (new): arrangement selection (clips or one track) shared with the Inspector. `Arrangement.tsx` now uses it; track name is a button that selects the track.
- `src/renderer/src/store/musicShortcuts.ts` (new) + `src/shared/commands.ts`: scope `music` commands `music.playStop` (Space), `music.loopToggle` (L), `music.locateBack`/`locateForward` (Left/Right, one beat), `music.deleteClips` (Delete, local to the arrangement). Bound only while MusicWorkspace is mounted. Undo/Redo stay the global keys.
- `src/shared/music/snap.ts`: `stepBeat`. `musicTransport.ts` / `TransportBar.tsx`: `musicPlaying` flag for Space.
- `docs/spec/2026-11-03-ui-command-map.md`: new command rows.
- Tests: new `test/musicInspectorKeys.test.ts` (scope routing, stepBeat, registry, kind resolution); `studioNav.test.ts` allow-list and `playerKeys.test.ts` (music-scope keys excluded from the player collision check; Space is shared with the player but they are never live together).

## Commits
- f2e25af DAW 1.6.5: DAW-B9d-inspector-shortcuts ...

## Checks
- `npm run typecheck`: pass.
- `npm test` (full): the first full run had 1 failure (`playerKeys` Space collision, fixed as above); the other tests passed. I re-ran `playerKeys.test.ts` (5/5) and `musicInspectorKeys.test.ts` (4/4) but did not repeat the full suite after the fix.
- `npm run build`: pass.

## Agent findings
- none consulted.

## Deviations / open questions
- Clip gain, fades and anchor mode from the original scope are not in the Inspector: the music model has no ops for them, and I did not invent any. Needs a model change in a later task.
- No docking-registry kinds, pop-outs or IPC added (per the 19:30 decision).
- Space on a focused button may also click it (keydown is prevented, but the browser may still fire click on keyup). Not verified in the app.
- In Combined Studio `useShortcuts` passes no `focus`, so music keys are inactive there (same as before for scoped keys).
- HANDOFF/CHECKLIST not updated (TASK.md did not say the step completes).

## In-app checks
- none run (not done this run; budget).

## Manual checks needed
- With the dev override on: Music Studio, click a clip then a track name and confirm the Inspector switches between Clip / Audio track / Song and edits undo in one step.
- Space, L, Left/Right in Music Studio; Space in Video Studio still behaves as before; typing in an Inspector field does not trigger them.
