## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) DAW-E4a2 cp2 slot UI (cp1 = previous commit)
Done: cp1, cp2
Next action: cp3 in-app check (planning/app/checks/daw-e4a2-plugin-state.mjs: stub gain 0.25 restored + meter, save refresh, missing plugin pass-through + byte-identical save; all-theme shots of slot notice + relink panel), help docs/help/music/plugins.md, full npm test + test:native + build, report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E4a2-plugin-state-ui-and-incheck
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E4a-plugin-state-host-and-slot-ui (commits a81403b0, 3dbaf56e, a58516c5, 2a49775d)
Owns: src/main/audioPlaybackIpc.ts (plugin state/preset IPC only), src/main/audio*.ts (plugin state relay only), src/main/pluginPresets.ts, src/main/pluginScanIpc.ts, src/preload (plugin state/preset bridge only), src/shared/plugins/*, src/shared/commands.ts (the five plugin commands only), src/renderer/src/components/music/* (plugin slot UI only), src/renderer/src/store/plugins.ts, the renderer's project-save hook (save refresh call only), docs/help/music/plugins.md, docs/spec/2026-11-05-plugin-host-design.md, planning/reports/UI-FEATURE-INVENTORY.md (new entries), test/plugin*.test.ts, test/plugin*.test.tsx, planning/app/checks/* (new plugin-state check only)
Must-not-touch: native/audio-service/** (the channel is done and tested), src/shared/music/model.ts readMusic/validateSection, built-in insert DSP, recording path, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginStateRelay.test.ts test/pluginStateProtocol.test.ts test/pluginSlotRelay.test.ts test/pluginState.test.ts + new tests; test/native/pluginStateService.test.ts; full npm test + npm run test:native + npm run build before the last commit

## Goal
Finish DAW-E4a (parent 3540a, Result partial): the state control channel (host mailbox, protocol 15, service restore before attach, render seeding) and main's relay (restore after add, re-send on blob change, notices, no-refresh set, `captureStates()`, `refreshChainStates()`) are built and tested. Left: the IPC + renderer save refresh, the slot UI, presets UI, the in-app check, help.

## What exists (read these, do not rebuild)
- docs/spec/2026-11-05-plugin-host-design.md section 10: "State control channel" + review findings (2026-11-12).
- src/main/audioPluginSlots.ts: `PluginSlotRelay.captureStates(): Promise<CapturedState[]>`; notices with `stateNotice: true` carry the slot's settings message (null clears it); `STATE_SAVE_FAILED`, `STATE_TOO_LARGE`.
- src/shared/plugins/pluginState.ts: `refreshChainStates(raw, fresh)` (null = nothing changed), `slotView`, `relinkCandidates`, `relinkSlot`, `discardPrevious`, `setApplyAnyway`, `STATE_NOT_RESTORED_NOTICE`.
- src/shared/plugins/presets.ts + src/main/pluginPresets.ts (store, `presetSaveAllowed`), from DAW-E4 cp1.
- src/renderer/src/components/music/PluginSlotsDialog.tsx (insert/bypass/remove; one `setPluginSlots` per edit) and src/renderer/src/store/plugins.ts (fed by `plugins:slot`).

## Checkpoints
1. Save refresh: IPC `plugins:captureStates` (editor window role, `musicStudio` gate, refused while locked; returns `{ chain, slotId, ok, data(base64)|message, pluginVersion }[]`), preload bridge, and in the renderer's project-save path: before the project is written, call it, build each changed chain with `refreshChainStates`, apply ONE `setPluginSlots` per changed chain WITHOUT an undo entry (label "Save plugin settings"; if the music command layer has no no-undo path, add the smallest flag for this one op and say so in the report), then save. A failed read keeps the old blob (notice already emitted by main). Done when: a unit test (fake relay/IPC) shows a save writes the new blob, a failed/version-differs/refused slot keeps its old blob byte-identical, and an unchanged state sends no command.
2. Slot UI (behind `musicStudio`, ux-guidelines, shared Dialog/notice, command registry): per slot show `slotView` status: Missing plugin (pass-through, "Relink plugin..."), corrupt/newer (kept, not editable), version-differs notice + "Apply saved settings" (`setApplyAnyway(true)` via setPluginSlots), runtime `stateNotice` text ("settings could not be restored" etc.), `previous` present -> "Discard old settings" (`discardPrevious`). Relink dialog lists `relinkCandidates` (scan cache, same category), applies `relinkSlot` (refusal text shown). Presets: "Save plugin preset..." / "Load plugin preset..." through pluginPresets.ts (save refused with `presetSaveAllowed` text for protected projects without profile encryption; a loaded preset = `withState` on the slot via setPluginSlots, so main re-sends it). Register the five commands in src/shared/commands.ts (Ctrl K) + slot context-menu entries; add them to UI-FEATURE-INVENTORY.md. Done when: store/dialog unit tests pass (notices per state, commands present, apply/discard/relink produce the expected setPluginSlots payloads).
3. In-app check (test instance, isolated MM_DATA, copy fixtures to temp, never the shared fixture): stub gain in a slot with a saved state at gain 0.25 -> play: master meter shows the 0.25 level (state restored before the first block); save -> saved music section has the refreshed blob; move the stub out of the scanned user folder, rescan, reopen: slot shows "Missing plugin", audio passes through, save keeps the blob byte-identical (compare the saved music section). Screenshots in planning/app/shots/ (every theme for the slot notice + relink dialog, per the all-themes rule), side-by-side with the board if one exists. Help docs/help/music/plugins.md: missing plugins, relink, presets, version notice, "settings could not be restored", save behaviour; real harness screenshots copied with `npm run help:shot`. Report, CODEX-LOG line, STATE, Status done. 3540a1 UIREVIEW follows.

## Manager decisions (made by the builder in DAW-E4a, keep them)
- Channel: per-host 1 MiB shared mailbox + req/rep events (no pipe); state calls on the host's main (JUCE message) thread, processing on a worker; read-once validation; protocol fault -> host killed (crash path); timeout -> mailbox closed for that host instance, slot keeps running.
- The service restores the pending or last good state in `HostedSlot::onReady`, before the audio client attaches (first start and crash restarts); a render session's host is seeded with the live slot's last good state and a failed restore FAILS the render (no silent defaults in an export).
- Protocol 15 (main <-> service) moves bytes in base64 chunks of <= 32 KiB; epoch-checked; CRC-32 on apply and pull. 256 MiB service-wide state buffer budget, zeroed on free.
- Main never parses state bytes. No-refresh on save for: restore refused/timed out (until a successful apply), version-differs (keepBlob), missing/corrupt/newer (never hosted). The save refresh has no undo entry.
- Deferred (recorded): two consecutive state timeouts are not escalated to a hang kill; the plugin's live state used by an export is the last applied/read state (an editor change since then is not in the export until the next save/get; editors are DAW-E5).
- Follow-up named 3540a0 (not 3540ab) so it runs BEFORE the queued 3540a1 UIREVIEW.

## Platform fit
Reuses: insert strip slot UI (3530a), Plugin Browser store, command registry, toast/notice component, shared Dialog. Registers: "Relink plugin...", "Save plugin preset...", "Load plugin preset...", "Apply saved settings", "Discard old settings" + slot context-menu entries. Specialised: none. New shared pattern: no.

## Commit rule
"1.6.11 plugins: DAW-E4a2 ... (claude-opus)" with the Co-Authored-By line; one commit per checkpoint; STATE updated before each.
