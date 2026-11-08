Task: DAW-C7 · Result: partial

Changes:
- `src/shared/music/model.ts`: track types folder, bus (group) and aux (return) are now mixer tracks (`MIX_TRACK_TYPES`); clip editing stays audio-only. Tracks gain `parent` (folder or group membership, no loops, a track cannot be its own folder), `invert` (polarity) and `sends` (max 8 per track, audio or group tracks only, must target an aux return). Markers gain `kind` (`marker` or `memory`). `punch` range added next to `loop`. Validation checks all references. New commands: `setParent`, `setSend` (upsert), `removeSend`, `setLoop`, `setPunch` (null clears), `setTrack.invert`, `addMarker.kind`. Removing a folder/bus or return releases its members and sends. Undo labels added.
- `src/shared/music/mixer.ts` (new, pure): `isMutedInMix` / `isAudibleInMix` (folder mute and solo propagate to members), `sendTapDb` (pre-fader tap ignores the fader; post-fader follows it), `polaritySign`, `returnInputs`, `nextMixName`.
- `src/renderer/src/components/music/Mixer.tsx`: strips carry `data-track-type` and a "Folder" / "Group" / "Return" label; "+ Folder", "+ Group", "+ Return" buttons add tracks as one undo step each.
- `test/musicMixer.test.ts` (new, 7 tests): folder mute and solo propagation; pre-fader send unaffected by fader, post-fader follows; send target and sender rules; folder cannot hold itself; removing a folder or return releases members and sends; markers, memory locations, loop and punch survive a JSON save/load round trip with an unknown field kept; mixer names.
- `test/musicModel.test.ts`: folder, bus and aux removed from the "reserved, refused" list (they are now editable types).
- Not committed (gitignored `planning/`): `planning/app/checks/c7-run.mjs` (the in-app check).

Commits:
- `178c8bd` 1.6.6 DAW mixer: DAW-C7 (partial) track types folder, group bus and aux return, membership with folder mute/solo propagation, sends pre/post fader, polarity, loop and punch ranges and memory-location markers as project data, pure mixer logic, add-track buttons on the mixer; routing matrix into master and sidechain/VCA/macros stay planned; tests

Checks:
- `npm run typecheck`: pass (no errors) after the final edit.
- `node --import ./test/ts-hooks.mjs --test test/musicMixer.test.ts test/musicModel.test.ts test/musicClipEdit.test.ts`: 30 pass, 0 fail.
- Full `npm test` (run once before the commit): 2115 tests, 2114 pass, 0 fail, 1 skipped.
- `npm run build`: pass.

Agent findings: none consulted (not asked for; no new architecture beyond the data model).

Deviations / open questions:
- NOT DONE from the scope: "routing into the master bus using the DAW-C1 routing matrix". Tracks still have no output-routing field; everything goes to master implicitly. This needs a decision on whether a track's output is a `RoutingMatrix` (C1) or a simple "master or group" choice.
- NOT DONE: the mixer UI does not yet show or edit sends, returns' inputs, polarity, folder membership, or the loop/punch/memory-location ranges. The data and commands exist and are tested; the UI controls are the next piece.
- Pan/balance: the existing `pan` is used; no separate balance control for stereo tracks.
- Solo rule chosen: when anything is soloed, a track is audible if it or one of its folders/groups is soloed, and never when muted (own or inherited). Planner to confirm.
- Send tap rule chosen: send level is in dB; a post-fader tap equals fader dB + level, a pre-fader tap equals level. No linear summing or return-bus gain staging yet.
- Mixer add buttons are plain buttons in a row after the strips (styles.css has an uncommitted edit from before this task, so no CSS was added). Seen in the 1280x720 screenshot: fits, unstyled.
- HANDOFF/CHECKLIST not updated: the step is not complete.
- `planning/app/checks/c7-run.mjs` is gitignored, so it is not in the commit.
- The feature matrix row E was left as "planned" (correct per the acceptance text), not edited.

In-app checks (isolated test instance, `node planning/app/checks/c7-run.mjs`):
- 1280x720: PASS. New music project; "+ Folder" and "+ Return" add a folder strip and a return strip; the mixer is in view. Screenshot: `planning/app/shots/c7-mixer-1280x720.png`
- 1920x1080: PASS. Same steps and result. Screenshot: `planning/app/shots/c7-mixer-1920x1080.png`
- Not checked in-app: mute propagation, sends, polarity, ranges (no UI for them yet).

Manual checks needed:
- Look at both screenshots: the folder and return strips and the unstyled "+ Folder / + Group / + Return" buttons. Judge whether the layout is acceptable before the controls are added.
- Decide the output-routing rule for DAW-C7 (matrix from C1 or master or group), and whether the remaining mixer controls (sends, polarity, ranges) belong in this task or a follow-up.
