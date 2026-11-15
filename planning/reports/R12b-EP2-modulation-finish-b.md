# R12b-EP2-modulation-finish-b

Agent: claude-opus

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
