# R12b-EP2-modulation-finish-b

Agent: claude-opus
Result: partial (cp1 + cp3 done; cp2 engine follower -> planning/queue/3712dbb-R12b-EP2-modulation-follower-engine.md)

## Re-promotion note (2026-11-20, claude-opus)
Task was promoted again after completion. cp1 43d546d92 and cp3 397a858b0 on HEAD; cp2 landed through 3712dbb (a9e0c4272,
66c3c7788; `git merge-base --is-ancestor 66c3c7788 HEAD` exit 0). Re-run: modulation, modulationEngine, modulationOverlay,
modulationFollower, pluginParamList: tests 36, pass 36, fail 0. Follow-ups 3712dbb1 (UIREVIEW) and 3712dbc already queued;
no new task, no code change. Result: done.

Journey status: Music Studio creator journey unchanged (no regression); the slot's Automate menu and the Modulate picker now
name a hosted plugin's parameters ("Automate Gain", "Bass · Stub Param · Gain") instead of only "Parameter <id>".

## What / why
- cp1 host parameter list (design below, senior-engineer reviewed): plugin host -> service -> main validator -> renderer
  store -> both menus. Touched modules: native PluginHandoff.h (StateOp 6, StateClient::params, StateServer paramsFn),
  PluginHost.cpp (writeParamList), PluginHostSupervisor.h (paramsGet, paramsBuf), Main.cpp (pluginStateParams, `params`
  flag), src/shared/plugins/pluginStateProtocol.ts, src/main/pluginParams.ts (new), src/main/audioPluginSlots.ts
  (paramList, paramsWaiters), src/main/audioPlaybackIpc.ts (`plugins:slot:params`), preload, renderer store/plugins.ts,
  PluginSlotSettings.tsx, modulationPanel.tsx; spec docs/spec/2026-11-05-plugin-host-design.md section 10.
- cp3: overlay harness at both sizes, shots read, help image + offline help.

## Commits
- cp1: R12b-EP2-modulation-finish-b cp1: host parameter list (see git log)
- cp3: R12b-EP2-modulation-finish-b cp3: overlay shots + help image
- final: report/STATE/log commit

## Tests (real output)
- npm run typecheck: clean (no output).
- test/pluginParamList.test.ts 6/6 (hostile list: duplicates, NUL/BEL, bidi, zero-width, 300-char, broken UTF-8, U+2028,
  leading combining marks; malformed lists refused whole; 4096 entries); with pluginStateProtocol/pluginStateRelay/
  pluginHosting: 18 pass 0 fail.
- test/native/pluginParamListNative.test.ts 1/1: the real host lists [{id 0, "Gain"}, {id 1, "Bypass"}] (Bypass = the VST3
  bypass parameter JUCE's wrapper adds); "Automate Gain" and "Bass · Stub Param · Gain" in both menus; state buffer untouched.
- npm run test:native (dot reporter): 128 tests, 1 fail: clapHostNative "the plugin's own child window is embedded in it and
  visible" + "moved; size held" (clap_host_test.cpp:382/399). Rerun alone: pass. Load flake of the CLAP editor window check,
  not this change (editor code untouched).
- automationNative + pluginStateService native: pass.
- full npm test: tests 5433, pass 5425, fail 0, skipped 8. npm run build: ok.
- Harness: hw.ps1 check mixer-modulation-overlay.mjs 1366x768 passAll, 1440x900 passAll (6 checks each, 7 themes shot).
  Shots read: planning/app/shots/mixer-modulation-overlay-{mirage,light,hc}-1366x768.png, -hardware-1440x900.png: dashed
  overlay, chip and lane line readable in each; nothing to fix. Help image docs/help/music/images/modulation-overlay.png.

## Codex decisions
- No protocol bump for the list: an older service refuses `pluginStateParams` ("unknown request") and main shows no list
  (cached [] for that load). Avoids touching 8 version-pinning tests; recorded in the spec.
- Params buffer separate from the state read buffer (review blocker 2); main routes op "params" to its own waiters
  (review blocker 1); validator strips by Unicode category (review answer).
- Renderer asks for the list lazily (slot menu shown, Modulate picker open) and only for ready/restarted slots; main asks the
  host once per slot epoch.

## Deviations
- Edited files outside Owns (needed for the cp1 path, Overlap-ok task): native/audio-service/src/PluginHandoff.h,
  src/main/audioPluginSlots.ts, src/shared/plugins/pluginStateProtocol.ts, docs/spec/2026-11-05-plugin-host-design.md,
  docs/MAP.md (regenerated), src/shared/offlineHelpPages.generated.ts (regenerated).
- cp2 not started (large RT engine work); its text is reproduced in the follow-up file (parent original stays in
  planning/roadmap/tasks/R12b-EP2-modulation-finish-original.md).

## Follow-ups
- planning/queue/3712dbb-R12b-EP2-modulation-follower-engine.md (cp2: engine follower, design via sidechain key edges).
- Size large UI change? No: cp1 only adds names to existing menus, so no UIREVIEW was queued.

## cp1 design: host parameter list (plugin-controlled data across process boundaries)

Path: plugin host (untrusted) -> audio service (Main.cpp, supervisor) -> main (validator) -> renderer store.
Reuses the DAW-E4a state mailbox and the pull path main already uses for saving state. No new handle, section, thread or IPC surface between processes.

1. PluginHandoff.h: new `StateOp kOpParamsBegin = 6`. `StateClient::params(alloc)` = `get()` with begin op 6 and its own cap
   `kParamsCap = 1 MiB` (4096 x (4 + 2 + 64*4) worst case = 1.07 MB, so the host bounds itself to 4096 entries and 64 UTF-8 code
   points, and anything over 1 MiB is "too-large"). `StateServer::serve` gets a third callback `paramsFn(std::vector<uint8_t>&)`;
   op 6 fills `getBuf` like op 1 (same `kOpGetChunk` follow-up; a later get-begin of either kind replaces getBuf). An older
   host answers op 6 with kStRefused (default branch), which main shows as "no list".
2. PluginHost.cpp (message thread, inside serveUnit): `paramsFn` serialises `u.params` (the numeric-ID parameters automation can
   already drive, sorted by id): `u32 count`, then per entry `u32 id, u16 nameBytes, nameBytes UTF-8` with name =
   `p->getName(64)`; stops at 4096 entries. The plugin's strings are not interpreted in the host or service.
3. PluginHostSupervisor.h: `paramsGet()` (control thread, sets `wantParams`); the runner thread calls `host.getParams()`
   (Fault -> kill, like getState); the bytes go into `readBuf` (NOT lastGood) and a state event `op:"params"` with
   `result:"ready", bytes, crc32` is posted. Pull/release are the existing `pluginStatePull`/`pluginStateRelease`.
4. Main.cpp: request `pluginParamsGet {track, slot, epoch}` (same field validation as pluginStateGet). stateEventJson already
   writes only fixed names; `op` gets the value "params".
5. Main (src/main/pluginParams.ts, pure): `parsePluginParamList(bytes)` -> `PluginParamInfo[]`: header count <= 4096 and
   consistent with the length; each entry fully inside the buffer (else the WHOLE list is refused); per entry: duplicate id ->
   dropped (first wins), UTF-8 decoded with fatal=false, control characters (C0, C1, DEL) and bidi controls (U+202A-202E,
   U+2066-2069, U+200E/F, U+061C) removed, trimmed, cut to 64 code points; an empty name after that becomes "" (the menu
   shows "parameter <id>"); id must be 0..2^32-1. Max 4096 kept. Trailing bytes after count entries -> refused.
6. audioPluginSlots.ts: `paramList(chain, slotId)` runs in `this.chain` (serialised with state capture), reuses readState's
   event-wait + pull with op "params"; caches the parsed list per (chain, slot, epoch) so the host is asked once per load;
   a failure caches [] for that epoch (no retry storm). validatePluginStateEvent accepts op "params" (same rules as get,
   bytes <= 1 MiB).
7. IPC: `plugins:slot:params(chain, slotId)` (wrap + chain/slotId validated like reenable) -> `{ params: PluginParamInfo[] }`;
   preload `plugins.slotParams`; renderer store/plugins.ts keeps a per-(chain, slotId) map (cleared when the slot's epoch/
   state changes to not-ready) and fetches on first need (slot menu open, Modulate picker open). The Modulate picker's
   `PluginParamLookup` and the slot's `automateMenuEntries(params)` read the same map.

Limits / risks: names are display text only (React text nodes, never HTML, never in file paths or commands). The list is not
saved into the project (ids already are, via lanes/assignments). Protected profiles: names are not media; nothing is written to disk.
