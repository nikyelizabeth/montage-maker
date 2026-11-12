## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) DAW-E4a report + follow-up (2a49775d pin, a58516c5 cp3b, 3dbaf56e cp3a, a81403b0 cp1-2)
Result: partial; rest in planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md; report planning/reports/DAW-E4a-plugin-state-host-and-slot-ui.md
Done (cp3b): slotPlan HostedSlot.restore/keepBlob/pluginVersion; PluginSlotRelay sends the saved state after add and on blob change, pluginState events -> stateNotice notices, noRefresh set, captureStates(); pluginState.ts refreshChainStates(); test/pluginStateRelay.test.ts 4/4.
Done: cp1, cp2, cp3a (protocol 15: Main.cpp pluginStatePut/Apply/Get/Pull/Release + pluginState event; SlotRunner staging/pending/lastGood/readBuf with 256 MiB budget + zeroing, restore in onReady before attach, render runners seeded with the live last good state (failed restore fails the render); src/shared/plugins/pluginStateProtocol.ts (fields, validation, event, stateChunks, StateAssembler); audioProtocol.ts v15; tests pluginStateService native + pluginStateProtocol pass)
Next action: none in this task (Status done, Result partial): the runner promotes planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md (save refresh IPC + renderer, slot UI, presets UI, in-app check, help), then 3540a1 UIREVIEW.
Failing: none (full npm test 3983 / 3979 pass / 1 fail = asioDevices version pin, fixed in 2a49775d)
Files in progress (uncommitted): none (pre-existing dirty planning/ paths and untracked Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/ are not mine, not committed)

# Task

Status: done
Output: a81403b0 3dbaf56e a58516c5 2a49775d (+ report commit); Result partial, follow-up planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md
Model: opus
Agents: claude-opus
Id: DAW-E4a-plugin-state-host-and-slot-ui
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E3a2-service-integration-effect-inserts (3530a), DAW-E4 cp1 (commit e82a833f)
Owns: native/audio-service/src/PluginHost.cpp, native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/PluginHandoff.h (state control channel only), native/audio-service/src/Main.cpp (plugin state commands only), native/audio-service/test/*, src/shared/audioProtocol.ts (plugin state messages only), src/shared/plugins/*, src/main/audio*.ts (plugin state relay only), src/main/pluginPresets.ts, src/main/pluginScanIpc.ts, src/preload (plugin state/preset bridge only), src/renderer/src/components/music/* (plugin slot UI only), src/renderer/src/store/plugins.ts, docs/help/music/plugins.md, docs/spec/2026-11-05-plugin-host-design.md, docs/security/plugin-threat-model.md, test/plugin*.test.ts, test/native/plugin*.test.ts
Must-not-touch: src/shared/music/model.ts readMusic/validateSection (slots stay validated per slot, outside the section check), built-in insert DSP (Dsp.h), recording path, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginState.test.ts test/pluginHandoffNative.test.ts test/native/pluginHostNative.test.ts + new tests; full npm test + npm run test:native + npm run build before the last commit

## Goal
Finish DAW-E4 (parent 3540, done in part): the project side is built and tested (commit e82a833f: `src/shared/plugins/pluginState.ts`, `presets.ts`, `src/main/pluginPresets.ts`, `setPluginSlots` music command, `test/pluginState.test.ts` 11/11). What is left: the host's get/set-state control channel, the restore-on-load / save-on-save wiring, the slot UI for missing / corrupt / version-differs / "settings could not be restored" with Relink and Discard, preset save/load UI, help, and the in-app check. Security-sensitive (new host control channel): senior-engineer (sonnet) reviews the written channel design BEFORE implementing.

## Checkpoints
1. Design (append to docs/spec/2026-11-05-plugin-host-design.md section 10 "As built"): a validated control channel service<->host for getState/setState (bounded message, size cap 16 MiB = PLUGIN_STATE_CAPS.stateBytes, checked before allocation; versioned, unknown fields refused; never on the audio thread; timeout -> slot "settings could not be restored", blob kept). Blob bytes travel main -> service -> host only; main never interprets them. senior-engineer review. Done when: note + verdict + accepted findings in the report.
2. Native: PluginHost implements getStateInformation/setStateInformation over the channel; HostedSlot exposes requestState/applyState on the control thread. Done when: a native test with the stub gain VST3 sets gain 0.25 via state, reads it back byte-identical, and a malformed/oversize state is refused without crashing the host; audio thread untouched (no allocation test still passes).
3. Main + renderer (behind musicStudio): on project load, `slotView` decides per slot: `host` + `restoreState` -> setState; `missing`/`corrupt`/`newer` -> no host, pass-through, notice on the slot; `version-differs` -> notice + "Apply saved settings" (setApplyAnyway via setPluginSlots). On save, getState for running slots -> `withState(makeBlob(...))` in one setPluginSlots step per chain (no undo entry for the save refresh: Codex decision to record). Relink dialog uses `relinkCandidates`; "Discard old settings" uses `discardPrevious`. Presets: save/load via pluginPresets.ts (refuse with `presetSaveAllowed` for protected projects without profile encryption). Uses shared components/registries (ux-guidelines, command registry: "Relink plugin...", "Save plugin preset...", "Load plugin preset..."). Done when: unit tests for the relay validation + store pass.
4. In-app check (test instance, isolated MM_DATA): open a project with the stub plugin in a slot, move the stub out of the scanned user folder, rescan, reopen: slot shows "Missing plugin", audio passes through, project saves with the blob byte-identical (compare the saved music section). Screenshot in planning/app/shots/. Help page docs/help/music/plugins.md (missing plugins, relink, presets, version notice). Report, CODEX-LOG line, STATE, Status done. 3540a1 UIREVIEW is already queued.

## Manager decisions (made by the builder in DAW-E4 cp1, keep them)
- Slots live in `track.pluginSlots` / `master.pluginSlots` (separate from the built-in `inserts`, so older builds keep them as unknown keys and the built-in chain validator is unchanged). Plugin slots run after the built-in inserts, in list order.
- Slots are validated one by one outside readMusic: a bad slot is `corrupt`, a newer one `newer`; both are carried byte for byte and only unchanged by setPluginSlots; the music section never turns corrupt because of a slot. A chain that is not a list is kept and not editable.
- Blob = JSON fields { v:1, encoding:'base64', data, bytes, crc32, pluginVersion, platform }; caps 16 slots/chain, 16 MiB/blob (string length checked before decoding), 128 MiB/section. CRC-32 detects damage only.
- Missing plugin = pass-through (no host), notice, relink offered (same uid, then name+vendor, then name, then vendor; same category). Same uid relink keeps the state; another plugin moves the old ref+blob to `previous` until discarded; a relink that would drop a second blob is refused.
- State from another plugin version or platform: kept, not applied, plugin runs with defaults until the user chooses "Apply saved settings" (`applyAnyway`); a fresh state from the host clears it.
- Presets: per profile `pluginpresets.json/.enc` (in storage.ts APP_FILES, converted on encryption on/off), never in a project; damaged file renamed aside, never overwritten; with encryption on a plaintext leftover is sealed aside and removed; protected-project presets need profile encryption.
- Commit rule: "1.6.11 plugins: DAW-E4a ... (claude-opus)" with Co-Authored-By line.

## Platform fit
Reuses: insert strip slot UI from 3530a, Plugin Browser store, command registry, toast/notice component, shared Dialog. Registers: "Relink plugin...", "Save plugin preset...", "Load plugin preset...", "Apply saved settings", "Discard old settings" commands + slot context-menu entries. Specialised: none. New shared pattern: no.
