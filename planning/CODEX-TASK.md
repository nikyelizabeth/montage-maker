## STATE (updated 2026-11-12T01:20 by claude-opus)
Last commit: (cp5) 1.6.11 plugins: DAW-E3a2 cp5 in-app check + help (cp1 = ab1002e6, cp2a = a1692f46, cp2b = 0435a869, cp3a = cc5119fe, cp3b = 88bb4942, cp4 = 103bd4ca)
Done: cp1, cp2a, cp2b, cp3a, cp3b, cp4, cp5. TASK DONE. Report planning/reports/DAW-E3a2-service-integration-effect-inserts.md.
cp5 done: harness:inserts 16/16 (planning/app/checks/daw-e3a2-inserts.mjs), test-hooks-only plugins:slot:testKill, PluginSlotsDialog via portal, help music/plugins.md + images/plugins-slot-crash.png, inventory line; npm test 3962/3965 0 fail, test:native 92/94 0 fail, build ok.
cp4 done: PluginInsert::prepareLockstep (zero latency, mix vs dry, 2 s deadline -> failed()), processLockstep accepts a bool wait (deadline), SlotRunner.offline (no restarts), OfflineRender hold/attachPlugin/failure(), Main.cpp PluginSlots::forRender/renderRunner + renderOffline bypassedPlugins/plugins + renderPull preparing/attach/failure; main audioRender pluginRenderError + bypassedPluginWarnings (job warnings = export report), describeSlot from relay nameOf; tests: mm-plugin-engine-test offline case, pluginSlotService 3/3, pluginRenderReport 2/2. Deviation: OfflineRender.h (not in Owns) edited because cp4 needs it.
cp3b done: store/plugins.ts slot runtime + notices (crash toast naming plugin + track) + pluginChips + pluginsDialog state + pluginSlotsAvailable; components/music/PluginSlotsDialog.tsx (insert scanned effect, bypass, dry/wet, Re-enable after crash, remove; one setPluginSlots per edit); Mixer strip insert chips open it (editor only); "Insert plugin..." command music.insertPlugin (registry, organisation, command map, snapshot, inventory); styles for mu-plugslot*; test/pluginSlotStore.test.ts 3/3. Runner lint:boundaries failure (Mixer.tsx window.api) fixed: availability check moved into store/plugins.ts.
Done: cp1, cp2a, cp2b (Main.cpp PluginSlots + protocol 13 pluginSlotAdd/Remove/Set/Status/Unlock/Kill(test hook) + pluginSlot event; PluginHostSupervisor.h SlotRunner (thread per slot), pinPluginBinary, HostedSlot abort event + guard retry; src/shared/plugins/pluginSlotProtocol.ts; audioService relays pluginSlot uncoalesced; tests pluginSlotProtocol + native pluginSlotService pass)
cp3a done: shared/plugins/slotPlan.ts (hostedSlots, planSlot), main/audioPluginSlots.ts PluginSlotRelay (after audio:playback:sync; plugins:slot events; plugins:slot:reenable), pluginScanIpc.pluginHostContext, preload plugins.onSlot/reenableSlot; test/pluginSlotRelay.test.ts 4/4.
Next action: none (task done; 3530a1 UIREVIEW already queued).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-E3a2-service-integration-effect-inserts
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E3 cp1-cp3 (commits 8d09b349, 56582b15, 6acc5805)
Owns: native/audio-service/src/Main.cpp (plugin slot commands + control-thread poll only), native/audio-service/src/RtEngine.h (plugin insert hook in the track chain only), native/audio-service/src/PluginHandoff.h, native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/PluginHost.cpp, native/audio-service/test/*, native/audio-service/CMakeLists.txt, src/shared/audioProtocol.ts, src/shared/plugins/*, src/main/audio*.ts (plugin relay only), src/main/pluginScanIpc.ts, src/preload (plugin insert bridge only), src/renderer/src/components/music/* (insert slot UI only), src/renderer/src/store/plugins.ts, docs/help/music/plugins.md, docs/spec/2026-11-05-plugin-host-design.md, docs/security/plugin-threat-model.md, test/plugin*.test.ts, test/native/plugin*.test.ts, package.json (test:native line only)
Must-not-touch: the audio callback's existing built-in insert DSP (Dsp.h behaviour), recording path, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginBusNegotiation.test.ts test/pluginHandoffNative.test.ts test/native/pluginHostNative.test.ts test/native/pluginSandboxNative.test.ts + the new service test; full npm test + npm run test:native + npm run build before the last commit

## Goal
Finish DAW-E3a (effects): put a hosted VST3 effect into a track's insert chain in the running audio service, with the C8 bypass / dry-wet controls, crash notice, and the "export states a bypassed plugin" rule. The building blocks are done and tested (see Manager decisions). Security-sensitive (new IPC surface): senior-engineer (sonnet) reviews the written protocol/IPC design BEFORE implementing.

## Checkpoints
1. Design note (append to docs/spec/2026-11-05-plugin-host-design.md, new section 14 "E3 wiring"): service protocol messages (pluginInsert add/remove/bypass/mix per track slot; plugin events: ready, refused-with-reason, crashed, restarted, unavailable; per-slot counters hostLate/sanitised), versioned per the ARCH-1 rule (unknown fields refused); where HostedSlot::poll runs (service control thread, ~100 ms); how main resolves a plugin key -> validated path (scan cache entry, not quarantined; path re-checked by handle) and decides launch policy via src/shared/sandbox/policy.ts loadDecision. senior-engineer review. Done when: note + verdict + accepted findings in the report.
2. Service: a plugin insert slot type in the track chain (RtEngine): the audio thread calls HostedSlot::client.process (stereo L/R, the engine is stereo) at the insert's position, with the C8 dry/wet + bypass glide around it; HostedSlot created/started/stopped on the control thread only; poll -> crash: force bypass + event to main. Done when: a new native test drives the engine (null device) with the stub gain plugin in a track chain and proves output = 0.5 x input delayed by one block at the slot, other tracks unaffected while the host is killed, and no allocation in render().
3. Main + renderer (behind musicStudio): insert a scanned effect on a track's insert slot (plugin list from the Plugin Browser store), negotiate with negotiateBus (refusal message shown, adapted notice shown on the slot), crash notice toast naming plugin + track, slot shows "Bypassed after a crash - Re-enable". Uses shared components/registries (ux-guidelines, command registry). Done when: unit tests for the main relay validation + renderer store pass, and the UI is reachable from the insert strip.
4. Export/offline: the offline render uses HandoffClient::processLockstep; a host failure fails the render with a visible error (design section 12); an export that included a slot bypassed before the render lists it in the export report. Done when: a test proves the error path and the report line.
5. In-app check (test instance, isolated MM_DATA): insert the stub effect (build/mm_host_stub_gain_artefacts/.../MirageStubGain.vst3, scanned from a user folder; elevate it to Trusted with the confirmed warning, because LPAC loading is task 3530b), play, kill the host process, confirm the bypass notice. Screenshot in planning/app/shots/. Help page docs/help/music/plugins.md updated (truthful: sandboxed plugins do not load yet unless 3530b landed). Report, CODEX-LOG line, STATE, Status done; queue nothing else (3530a1 UIREVIEW already queued).

## Manager decisions (made by the builder in DAW-E3, keep them)
- Split: E3a effects (this + done cp1-3), 3530b LPAC plugin load, 3530c instruments + MIDI.
- One host process per plugin (HostedSlot) = the sandboxed default (one AppContainer per plugin id + binary hash cannot be shared); grouping is 3566-DAW-E6b on top.
- Handoff: one block latency (blockFrames), late/missing/odd block = dry line of the SAME latency (no stale repeat), 32-sample fade on transitions where the wet block exists, host output sanitised (NaN/Inf -> 0, clamp +-8.0), exact per-slot stamps (generation << 40 | seq+1), region replaced (never reused) on restart, old region freed after 2 audio blocks.
- Crash: force-bypass the blamed slot, restart with RestartGuard (3 in 60 s, 250 ms doubling backoff, then unavailable); slot stays bypassed until the user re-enables it.
- Bus negotiation (src/shared/plugins/busNegotiation.ts): exact > subset (unprocessed channels pass through dry, named in the notice) > lossless upmix; else refused with a message. Pass-through counts as carried (no channel dropped). The engine is stereo today, so in practice: stereo plugin on stereo track, mono track via upmix; others refused with the message.
- Host status via the region header (hostReady 1..5, detail), no extra control pipe; plugin stdout/stderr to NUL; SetDefaultDllDirectories.
- Commit rule: "1.6.11 plugins: DAW-E3a2 ... (claude-opus)" with Co-Authored-By line.

## Platform fit
Reuses: insert strip (MX5/C8), Plugin Browser store, command registry, toast/notice component. Registers: "Insert plugin..." command, insert-slot context menu entries. Specialised: none. New shared pattern: no.


## Runner automatic check FAILED (2026-11-11T23:09:43) - FIXED in cp3b
lint:boundaries failed on uncommitted cp3b work (Mixer.tsx called window.api); fixed (store/plugins.ts pluginSlotsAvailable), lint:boundaries ratchet ok.

