# DAW-E4a plugin state: host control channel, protocol 15, main relay

Agent: claude-opus
Result: partial (cp1, cp2, cp3 main side done; renderer save refresh, slot UI, presets UI, in-app check, help -> follow-up planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md)

## Journey status
Music Studio plugin journey: a hosted plugin's settings now survive in the engine (restore before the first audible block, crash restart, export render), and main can read them back for saving. Not yet user-visible: the save path does not call the refresh, and the slot UI has no settings notices / relink / presets yet (follow-up). No existing journey stage regressed (full npm test green after the version-pin fix).

## What and why
- **cp1 design** (spec section 10, "State control channel"). JUCE's VST3 wrapper requires get/set state on the message thread and takes a MessageManagerLock otherwise (would deadlock in our host, which has no dispatch loop), so the host's main thread becomes the control/message thread and processing moves to a worker. Transport: per-host shared mailbox + two events (no pipe, so neither side blocks on a slow writer).
- **senior-engineer review (sonnet), approve with changes; all accepted** and written into the spec: 1 MiB chunked window instead of a 16 MiB section (commit charge); wait on rep + host process + abort, size-scaled timeouts; apply state in an `onReady` hook BEFORE the audio client attaches (also for `poll()` restarts); message dispatch on the host control thread; read-once validation; zeroing; no-refresh rule extended to version-differs/missing. Deferred (recorded in spec + follow-up): no hang escalation after two timeouts; export uses the last applied/read state.
- **cp2 native**: `PluginHandoff.h` StateClient/StateServer (getBegin/getChunk/setBegin/setChunk/setCommit; cap checked before allocation on both sides; hostile reply = fault -> host killed; timeout closes the mailbox for that host instance; wrong generation ignored). `PluginHostSupervisor.h`: mailbox per region generation, `setState/getState`, `onReady`. `PluginHost.cpp`: argc 15, worker thread for processing, main thread serves state and dispatches messages; a payload JUCE cannot read as a VST3 state is refused without calling the plugin. Stub gain VST3 got a state (gain, default 0.5, so every older test is unchanged).
- **cp3a protocol 15** (`Main.cpp`, `src/shared/plugins/pluginStateProtocol.ts`, `audioProtocol.ts` v15): put/apply/get/pull/release + `pluginState` event; SlotRunner staging/pending/last-good/read buffers (256 MiB service budget, zeroed on free); render sessions seeded with the live last good state, a failed restore fails the render.
- **cp3b main relay** (`audioPluginSlots.ts`, `slotPlan.ts`, `pluginState.ts`): state sent right after `pluginSlotAdd` and again when the blob changes; `pluginState` events -> `stateNotice` notices; no-refresh set; `captureStates()`; `refreshChainStates()`.

## Commits
- a81403b0 cp1-2 design + review + native mailbox
- 3dbaf56e cp3a protocol 15
- a58516c5 cp3b main relay
- 2a49775d version pin in asioDevices.test.ts

## Tests (real output)
- pluginHostNative + pluginHandoffNative: 2/2 pass ("plugin state (DAW-E4a): ... get: ok, 209 bytes / set 0.25: ok / malformed: refused", "state mailbox: ... hostile mode 1/2/3/5: fault", ALL PASSED both).
- pluginEngineNative, pluginSlotService, pluginInstrumentNative, pluginSandboxNative: 10/10 pass ("allocations in render(): 0").
- pluginStateService (new, real service): 1/1 (get/pull, gain 0.25 applied, read-back byte-identical, junk refused, stale epoch / out-of-order / CRC / oversize refused, offline render = 0.25 x reference, max diff < 1e-6).
- pluginStateProtocol 3/3, pluginStateRelay 4/4, pluginSlotRelay + pluginState 20/20, audioProtocolV2 9/9, audioServiceV2 + pluginSlotService 45/45 (after pins 14 -> 15).
- Full `npm test`: 3983 tests, 3979 pass, 1 fail, 3 skipped. The failure: `test\asioDevices.test.ts:99 protocol 9: deviceControlPanel takes no fields - 15 !== 14` (version pin); fixed in 2a49775d, asioDevices 20/20 after.
- `npm run typecheck` ok; `npm run build:native` ok (no warnings in changed files); MAP regenerated each commit.
- Not run this session: `npm run test:native` (full), `npm run build`: due before the follow-up's last commit (task rule: last commit of the task).

## In-app checks
None this session (no user-visible change yet); the follow-up's cp3 has the in-app check.

## Deviations / Codex decisions
- `test/audioProtocolV2.test.ts` and `test/asioDevices.test.ts` are outside Owns: one-line protocol version pins 14 -> 15, forced by the protocol bump (no behaviour change).
- Follow-up named `3540a0-...` (not `3540ab`) so it sorts before the already queued `3540a1-UIREVIEW-DAW-E4a.md`.
- Dirty paths present on entry and not committed by me: planning/CURRENT-RULES.md, planning/app/shots/daw-e3b-*.png (8), planning/queue/3540a-... (deleted by the runner's promotion), planning/roadmap/RELEASE-MAP.md, Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.

## Follow-ups
- planning/queue/3540a0-DAW-E4a2-plugin-state-ui-and-incheck.md (save refresh IPC + renderer, slot UI, presets UI, in-app check, help).
- Original task text: planning/roadmap/tasks/DAW-E4a-plugin-state-host-and-slot-ui-original.md.

## Stale re-promotion 2026-11-20 (Agent: claude-opus)
The runner promoted this task again. All four checkpoints are on develop: cp1-3 here (a81403b0a, 3dbaf56ed, a58516c52, 2a49775d9), the remainder in DAW-E4a2 (7272bf51e, 1f1c2ff6f, fa66dd167: save refresh, slot UI, presets, in-app check 23/23, help). UIREVIEW (a019fd52c), fix round (0c98402ac) and re-review PASS (73bc630e2) are done; low polish items are in queue-hold/3540a1c. Re-run now: `node --import ./test/ts-hooks.mjs --test test/pluginState.test.ts test/pluginStateRelay.test.ts test/pluginSlotActions.test.ts test/pluginSaveRefresh.test.ts` -> tests 25, pass 25, fail 0. No code changed, no follow-up queued. Result: done.

Dirty tree on entry (not committed by me): many tracked planning/ files (planning/app/checks/*.mjs, planning/app/shots/*.png, deleted planning/ALERT-A-stray-renderer-music-folder.md, ...). Left untouched.
