# Plugin hosting design (DAW-E1, release 1.6.8)

Status: design, no hosting code yet. Written before DAW-E2 (scanner), E3 (VST3 hosting), E4 (state), E6 (latency).
Supersedes the line "Plugin editors run in the service process" in `2026-11-04-daw-engine-adr.md` section 4.

## 1. Decision

Plugins run in a **separate plugin-host child process**. They never load inside the audio service. Scanning uses a third, short-lived scanner process. Reason: plugins are untrusted, crash-prone native code; isolating them is cheaper than recovering the audio service (which owns the device, recording and transport) after a plugin crash. Cost: at least one block of added latency per hosted plugin chain, plus a shared-memory handoff; this is measured in DAW-E3/E6 and reported through PDC. Reopen only with measured evidence (`planning/roadmap/ARCHITECTURE-READINESS.md`).

## 2. Process model

```
Electron main ──named pipe (ARCH-1 protocol, ACL: current user)──► audio service (native, JUCE; supervises)
                                                                      │  spawns, owns lifetime
                                                                      ├──► plugin-host child (loads VST3, owns editor windows)
                                                                      └──► scanner (short-lived, DAW-E2; one plugin file per run)
```

- The **audio service supervises** the host: it starts it lazily on the first hosted plugin, pings it, restarts it (section 7), and kills it on service exit (job object so no orphan survives). The scanner is started on request from main, never at startup.
- The **plugin-host** loads plugins, runs `processBlock`, saves and restores state, and owns the native window of each plugin editor. The renderer never talks to the host; main relays editor open/close and state requests through the service (validated, section 8).
- The **scanner** loads one plugin file, reads its description, exits. Crash or timeout means quarantine (E2).
- No plugin hosting, scanning or editor work runs on the audio callback thread or the service control thread's real-time path.

## 3. Audio exchange (service <-> host)

- One shared-memory region per hosted slot chain, created by the service (current-user ACL, random name passed on the host command line or an inherited handle, never a guessable fixed name). It holds per-direction blocks: `N` slots (N >= 2, default 4) of `channels x blockFrames` float32 plus a header (sequence number, frames, flags, MIDI count).
- Handoff is **bounded and non-blocking**: single producer / single consumer rings with atomic sequence counters; a wake-up uses an auto-reset event the host waits on. The audio callback **never waits** on the host: it writes the input block, posts the event, and reads the output block that was due this callback.
- **Late or missing host block means bypass for that block**: the service passes the dry (or, for instruments, silent) signal for that slot, crossfading over the existing 128-sample rule only when bypass state changes for more than one consecutive block, and counts one underrun in the report (`xruns`-style counter, plus a per-slot `hostLate` counter surfaced to the UI). It never repeats stale data, never blocks, never allocates.
- Steady-state added latency is `handoffBlocks x blockFrames` (default one block); the host reports it and PDC includes it (section 9). Running the host one block ahead is allowed when the transport is playing from stored clips (offline-known input); live input monitoring uses the minimal handoff.
- Offline render (DAW-B8) uses the same host but in lockstep (blocking, deterministic): the render job may wait because it is not on a device callback.

## 4. MIDI to instruments

MIDI events for instruments are produced **by the service** (from the sequenced music data and recorded or live device input), as events with **sample offsets within the block** (ADR section 3, JUCE `MidiBuffer` convention), written into the block header region of the shared block. The renderer never sends MIDI to the host or the service for real-time playback (it only edits project data; live-keyboard preview goes through the existing validated service request). Count and size per block are capped; excess events are dropped and counted, never reallocated.

## 5. Bus layout negotiation (IMM-PLUG)

1. Offer the **track's channel layout** (layout registry, no maximum, speaker roles) to the plugin's main bus.
2. If refused, try the layouts the plugin reports accepting (from the scan record), preferring the closest by channel role match, then by channel count.
3. If the chosen layout differs from the track layout, **tell the user** (visible notice on the slot: "plugin runs as <layout>; adapted from <layout>") and show the adaptation (up/down mix rule) used.
4. **Never silently drop channels.** If no accepted layout can carry all channels without loss, the slot is not inserted as-is: the user must choose (split to supported groups, a downmix they confirm, or cancel). Sidechain and auxiliary buses follow the same rule; unconnected auxiliary buses are disabled and reported.

## 6. Scanner and quarantine (specified here, built in DAW-E2)

- Scan runs in the scanner process, one plugin file per child, with a timeout; the persistent cache records path, size, mtime, plugin id, name, vendor, format, accepted layouts, scan result. Cache lives per profile in private storage (encrypted for protected profiles); locked or other profiles' cache is never read.
- Crash, hang, invalid description or a timeout adds the file to the **quarantine list** (with reason and date); quarantined files are not loaded again until the user clears the entry or the file changes (size/mtime). A plugin that crashes the host repeatedly (section 7) is quarantined too.
- Scan paths are the standard VST3 folders plus user-added folders; main sanitises and validates every path before it reaches any process.

## 7. Crash policy

- The service detects host death (process handle, pipe/event timeout, heartbeat counter in shared memory).
- On crash: **restart the host** (exponential backoff, a limit of N restarts in M seconds, as the service supervisor does), **bypass the affected plugin slots** immediately (dry passthrough, section 3), and show a **visible notice** naming the plugin and the track. The service, transport, recording and other tracks keep running; no audio glitch beyond the bypassed slots' own signal.
- After restart, slots reload with their stored state blob (section 10), except the plugin(s) blamed for the crash, which stay bypassed until the user re-enables them. A crash loop (limit reached) leaves all plugin slots bypassed and the host marked unavailable; video and built-in processing are unaffected.
- A hung `processBlock` (missed N consecutive deadlines) is treated as a crash: host killed and restarted.
- Recording is never routed through the host before capture: recorded data is written from the service's input, so a plugin crash cannot lose a take (monitoring plugins are bypassed on crash).

## 8. Security and trust boundaries

Plugins are untrusted native code with **user rights** (no sandbox claim: a malicious plugin can do what the user can do; isolation is for crash containment and for limiting what we hand over).

| Message | Direction | Trust boundary | Validation |
|---|---|---|---|
| Renderer request (insert/remove/open editor/set param) | renderer -> main | renderer untrusted | existing guarded IPC; editor role only; `musicStudio` gate |
| Relay to service | main -> service | main trusted, service validates | ARCH-1 versioned protocol; strict types, ids, ranges, no NaN; unknown fields refused |
| Service control to host | service -> host | host untrusted | fixed binary/JSON schema, size caps, version byte |
| Host reply / events / state blob | host -> service | **host untrusted** | length and type checks before use; blob size cap; never interpreted by us (opaque); values clamped; a bad message counts as a crash |
| Audio and MIDI blocks | both | host untrusted | shared region of fixed layout; header read once, indices masked; frames/channels checked against negotiated values |
| Scanner output | scanner -> service/main | scanner untrusted | strict schema, size caps |

Rules:
- **No Library keys or other key material reach the host or scanner**, ever: not in arguments, environment, messages or shared memory. Protected media is decrypted in memory by main/service; the host receives only audio blocks for the slot.
- The host and scanner receive **no paths outside the plugin's own folder** (the plugin binary and its bundle). Main sanitises paths (no `..`, no UNC or device paths, no reparse targets outside the folder). No other profile's files, no project file paths, no media paths. Plugins can still touch the disk with user rights; we do not claim to prevent this.
- **No plaintext temp media for protected content**: host exchange is memory-only; the host is given no temp directory for such content, and logs carry no project names or protected paths. State blobs of protected profiles are stored encrypted with the project data.
- Locked, hidden or decoy content never appears in host state, logs or notices.
- The host runs without elevation, with a minimal environment, as a job-object child that dies with the service.
- Editor windows are native child windows owned by the host; they are closed when the profile locks, logs out, or the service stops.

## 9. Latency and PDC (DAW-E6)

- The host reports each plugin's `getLatencySamples()` plus the handoff latency of its chain to the service; the service adds the sum into the graph's latency and reports it through the ARCH-1 protocol v2 fields (`getLatency`, `transportState.outputLatencySamples`/`inputLatencySamples`; E6 adds per-slot/per-track plugin latency fields as an optional, backwards-compatible extension). A host restart or latency change is a graph change (swap with the 128-sample crossfade).
- PDC aligns tracks using the reported values; offline render uses the same values so preview and export agree.

## 10. State format (reference for DAW-E4)

Plugin state is an **opaque, versioned blob**: header (`magic`, `format version`, plugin format and id, plugin version string, size) followed by the plugin's own state bytes. We never parse the bytes. Stored in the project as an optional section so a missing plugin loads as a placeholder that keeps its blob. Size capped (default 16 MiB per slot); a blob over the cap or with a bad header is refused. Unknown future blob versions are kept untouched (extension point; no project migration needed for new formats).

**As built (DAW-E4, `src/shared/plugins/pluginState.ts`, `presets.ts`, `src/main/pluginPresets.ts`):**
- Slots live in `track.pluginSlots` / `master.pluginSlots` (optional; older builds keep the unknown key unchanged). A slot = `{ v: 1, id, plugin: { format, uid, name, vendor, version, category }, bypass, mix, state?, applyAnyway?, previous? }`; the header above is held as JSON fields: `state = { v: 1, encoding: 'base64', data, bytes, crc32, pluginVersion, platform }`. Caps: 16 slots per chain, 16 MiB per blob (checked on the string length before decoding), 128 MiB per section. CRC-32 detects damage only (not a security measure).
- Slots are validated one by one, outside `readMusic`: a bad slot is `corrupt`, a newer one `newer`; both are kept byte for byte, pass audio through, and can only be carried unchanged by `setPluginSlots` (one undo step). A chain that is not a list is kept and not editable. The music section itself never becomes corrupt because of a slot.
- On load (`slotView`): plugin not installed -> `missing` (pass-through, no host, notice, relink offered: same uid, then name + vendor, then name; same category). State from another plugin version or platform -> `version-differs`: the plugin runs with defaults, blob kept, applied only after the user chooses "Apply saved settings" (`applyAnyway`). A host that cannot apply a state shows "settings could not be restored" (runtime only; blob kept).
- Relink to another plugin moves the old reference + blob to `previous` until the user discards it; a relink that would drop a second blob is refused.
- Presets: per profile (`pluginpresets.json` / `.enc`, converted with the other app files on encryption on/off), never in a project. A damaged file is renamed aside, never overwritten; with encryption on, a plaintext leftover is sealed aside and removed. A preset from a protected project needs the profile's encryption on.
- Protected projects: blobs are inside the project envelope (encrypted with the project); no temp files.
- Not yet wired: the host get/set-state control channel and the slot UI (follow-up 3540a after 3530a).

**State control channel (DAW-E4a design, written before implementation).** Blob bytes travel main -> service -> host (and back) only; nobody but the plugin interprets them. Never on the audio thread of the service or of the host.

*Host side.* JUCE's VST3 wrapper requires get/set state on the **message thread** and takes a `MessageManagerLock` otherwise (a second thread would deadlock: the host has no running dispatch loop). So the host's main thread (which creates the plugin and the JUCE initialiser) becomes the control thread, and block processing moves to one worker thread started after `hostReady`. State calls therefore run concurrently with `processBlock`, which is the normal VST3 contract (state from the UI thread, process from the audio thread). The heartbeat stays on the processing thread, so a hang inside `processBlock` is still detected (section 7); a plugin stuck in a state call does not stop the heartbeat and is handled by the channel timeout below.

*Transport (service <-> host).* Per host start (same lifetime and generation as the audio region): one unnamed pagefile-backed section **"state mailbox"** = header + a 1 MiB payload window through which a state of up to `PLUGIN_STATE_CAPS.stateBytes` (16 MiB) moves in chunks (as built after review, below) and two unnamed auto-reset events `req` (service -> host) and `rep` (host -> service). The three handles are inherited like the region (`LaunchRequest::inherit`) and passed on the command line (argc 12 -> 15). No pipe, so neither side can be blocked by the other writing slowly: the service writes, sets `req`, and waits on `rep` with a deadline and the slot's abort event.
Header (little endian u32): `magic 'MMST'`, `version 1`, `generation` (= region generation), `reqSeq`, `op` (1 get, 2 set), `reqBytes` - written by the service only; `repSeq`, `status` (1 ok, 2 refused: the state was not accepted or the plugin threw, 3 too large: the plugin's state exceeds the cap), `repBytes` - written by the host only.
- Set: the service writes the payload, then `op/reqBytes`, then `reqSeq` with release ordering, then sets `req`. The host reads `reqSeq/op/reqBytes` **once**, checks magic/version/generation, `op` in {1,2}, `reqBytes <= cap` (checked before it allocates), copies the payload into its own buffer, refuses (status 2) a payload JUCE cannot read as a VST3 state (`getXmlFromBinary` null) without calling the plugin, else calls `setStateInformation` and answers 1.
- Get: the host calls `getStateInformation`; a result over the cap is answered with status 3 and no payload (never truncated).
- The service reads `repSeq/status/repBytes` **once** after `rep`, then validates: `repSeq == reqSeq`, `status` in {1,2,3}, `repBytes <= cap` (and 0 unless get+ok); only then allocates and copies `repBytes` out of the mailbox. Any violation is a **protocol fault**: counted, the host is killed and goes through the crash path (section 7, forced bypass, restart) - the untrusted host is never believed after a bad message.
- Timeout (5 s per operation) or abort: the result is `timeout`; the mailbox is **closed for that host instance** (no later request reuses it, so a late reply can never be confused with a new one); the slot keeps running with its current settings; the next host start gets a fresh mailbox.

*Service side.* Each `SlotRunner` keeps a **staging buffer** (allocated only after the declared total passed the cap check) and the **last good state** (the last state applied or read successfully). Every mailbox operation runs on the slot's own runner thread (never the pipe/control thread or the audio thread). When the host becomes ready - first start or a restart after a crash - the runner applies the pending/last good state **before** it posts `ready`, so the control thread publishes the insert only after the settings are in (no audible burst of default settings); a failed apply still posts `ready` (the plugin runs with defaults) plus a `pluginState` event `refused`/`timeout`. Buffers are zeroed and freed when the slot is removed, replaced, or on `pluginSlotRemove { all: true }` (profile lock).

*Protocol 15 (main <-> service, ARCH-1 rule: refused with "needs protocol 15" below it; strict field lists, unknown fields refused).* JSON frames stay under 64 KiB, so bytes move in base64 chunks of at most 32 KiB decoded (the `renderPull` pattern):
- `pluginStatePut { track, slot, epoch, offset, total, data }` - `total` 1..16 MiB (checked before the staging buffer is allocated, at `offset 0` only), chunks strictly in order (`offset` = bytes received so far), data decodes to 1..32768 bytes and must not pass `total`. Any error discards the staging buffer.
- `pluginStateApply { track, slot, epoch, bytes, crc32 }` - staging complete and matches `bytes` + CRC-32 (damage check only); the runner applies it now (slot ready) or as soon as the host is ready (before `ready`, above). Reply `{ accepted: true }`; the outcome is the event.
- `pluginStateGet { track, slot, epoch }` - reply `{ accepted: true }`; the runner reads the state from the host into its read buffer; event follows.
- `pluginStatePull { track, slot, epoch, offset }` -> `{ offset, total, data }` (<= 32 KiB decoded per reply, main may pipeline), `pluginStateRelease { track, slot, epoch }` frees the read buffer (also freed on the next get, removal, or after 60 s).
- Event `pluginState { track, slot, epoch, op: 'set'|'get', result, bytes?, crc32? }`, `result` = `applied | ready | refused | too-large | timeout | not-running | fault` (fixed names, never plugin text). A wrong `epoch` is refused (`stale slot`) on both sides, as for `pluginSlot*`.
- main validates every field (`validatePluginStateEvent`), compares the pulled bytes with `bytes` + `crc32` before using them, and wraps them with `makeBlob` (pluginVersion from the scan record, platform). main never parses the bytes.

*Review (senior-engineer, sonnet, 2026-11-12): approve with changes. Accepted, amending the text above:*
- *Small window, not a 16 MiB section.* The mailbox payload is a 1 MiB window (`kStateWindow`); a state moves in chunks, one round trip each: `getBegin` (host answers the total, checked against the cap before the service allocates) / `getChunk`, `setBegin` (total; the host refuses over the cap before it allocates) / `setChunk` (offset must equal bytes received) / `setCommit` (calls the plugin). Commit charge per host = about 1 MiB.
- *Wait set.* Every reply wait is on `rep`, the host process handle and the slot's abort event; a dead host ends the wait at once. Timeouts: 2 s per chunk, 10 s for `getBegin`, `setCommit` 5 s + 1 s per MiB.
- *Before attach, not before `ready`.* `HostedSlot::start()` runs an `onReady` hook after the host is ready and BEFORE the audio client attaches, on the first start and on a restart inside `poll()` alike, so no default-settings audio is ever published when a state exists. A fault or host death inside the hook is a failed start (crash path).
- *Message thread.* The host's control loop uses `MsgWaitForMultipleObjects` and dispatches posted Win32/JUCE messages (`callAsync`, `AsyncUpdater`) between requests; the worker runs at the main thread's former priority; the audio `wake` event is used only by the worker.
- *Untrusted fields.* The service reads `repSeq/status/repBytes/repTotal` once; a sequence other than its own, an unknown status, `repBytes` over the window, a total over the cap, or a chunk of the wrong size is a fault. The host ignores a mailbox whose magic/version/generation is not its own (no reply: the service times out).
- *Zeroing.* The mailbox is zeroed (`SecureZeroMemory`) before it is unmapped; staging and last-good buffers are zeroed when freed.
- *Failed-restore rule extends to `version-differs` and `missing`.* Main keeps a per-slot "do not refresh" flag (survives host restarts), cleared only by a successful set, "Apply saved settings", or a relink; a save-time `get` that fails keeps the old blob with a notice. A "dirty" tracker limits save-time gets to slots whose host reported activity since the last save (follow-up if not built in cp3).
- *Deferred (recorded risk):* two consecutive timeouts are not yet escalated to a hang kill (the mailbox closes after the first, so the slot keeps running and is only not saved/restored until its next start); a project-wide blob cap beyond the existing 128 MiB section cap stays as is.

*UI outcomes.* `refused` or `timeout` on load -> slot notice "Settings could not be restored" (plugin runs with defaults, blob kept untouched in the project, so saving does not lose it: the save refresh only replaces a blob with a successful `get`). `too-large` on save -> notice "Settings are too large to save (over 16 MB)", previous blob kept. A slot whose restore failed is not refreshed on save until the user changes or re-applies it (otherwise a save would overwrite the good blob with the defaults).

*Renderer wiring (DAW-E4a2).* Before every project write (`App.saveProject`, also Save as / plain copy), `store/plugins.ts refreshPluginStatesForSave()` calls `plugins:captureStates` (editor only, Music Studio gate, refused while locked, never starts the service) and applies ONE undo-free `setPluginSlots` per changed chain (`shared/plugins/pluginState.ts saveRefreshCommands` -> `refreshChainStates`; `musicCommand {noUndo}` -> store edit `{record:false, keepHistory:true}`: music steps are whole-section replaces, so stored steps stay valid). A project without plugin slots never asks main. Slot UI and the five commands (`music.pluginRelink/SavePreset/LoadPreset/ApplySaved/DiscardOld`) run `shared/plugins/slotActions.ts`; a missing (pass-through) slot shows as not processing. Presets: `plugins:presets:list/get/save` (per profile, `presetSaveAllowed` with "protected" = renderer flag OR any unlocked protected domain). Save preset first runs the save refresh so the preset is the live state. Not built: the "dirty" tracker above (every refreshable running slot is read on save).

## 11. Format staging and licences

Honest labels: no format is claimed as supported unless implemented and tested. Licence text was **not fetched** during this task (no network tool was available in the unattended run); entries show what is believed, to be verified from the official source before any bundling or release claim, and the date of checking recorded here by the task that does it.

| Format | Stage | Label | Licence (official source) | Read |
|---|---|---|---|---|
| VST3 (Windows) | Stage 1, implemented by DAW-E3 | planned until E3 ships and passes its tests | VST3 SDK believed MIT (v3.8+); Steinberg SDK page | **not fetched** |
| AU (macOS) | Staged | planned, untested | Apple AudioUnit SDK; Apple terms | **not fetched** |
| CLAP | Staged | planned, untested | believed MIT; cleveraudio repository | **not fetched** |
| LV2 (Linux) | Staged | planned, untested | believed ISC/MIT-style; lv2plug.in | **not fetched** |

Policy: no proprietary plugin binaries, sample libraries or paid algorithms are bundled or redistributed without rights. The plugin capability register lists AU, CLAP and LV2 as "planned, untested". The service ships only the VST3 SDK headers licence as verified in E3.

## 12. Review findings accepted (senior-engineer, 2026-11-05)

These amend the sections above; where they differ, this section wins.

**Shared memory (amends 3, 8).** The host is untrusted but writes memory the callback reads.
- Frames, channels, MIDI count and flags come only from the values negotiated at setup, never from the host-writable header. Sequence numbers are checked against the expected value, not just "newer".
- Host output is sanitised in the callback: NaN, Inf and denormals are zeroed and a clamp limit applies, with a counter. Only the host-to-service block is host-writable; the service-to-host region is mapped read-only in the host where the OS allows.
- The service writes audio and MIDI first, then publishes the sequence counter with release ordering. MIDI cap per block: 1024 events; excess dropped and counted.

**Wake-up event and restart (amends 3, 7).** Events and regions are created before the audio thread starts. Handle duplication, host start/kill and region replacement run only on the control thread; the callback sees the region through an atomic pointer swap and never a half-torn-down region. Each region carries a generation counter; a stale host cannot write into a new region and a new host never reuses an old one.

**Offline lockstep (amends 3).** Each block has a deadline. On a hang or crash the render job **fails with a visible error** (no silent bypass in an export, because it would break preview/export parity).

**Crash blame (amends 7).** One host process holds several plugins, so blame is by bisection: after a crash loop the host restarts with one plugin at a time to find the culprit. A host per track or per vendor is the recorded later option if shared-host crashes prove costly.

**Bypass (amends 3, 9).** Every bypass transition uses a short fixed fade (32 samples), counted per slot. A transient bypass keeps the compensated latency: the dry signal passes through a delay line of the same length so PDC and track alignment do not change. Crash bypass of a monitoring plugin changes the monitor level and latency; the notice says so.

**Paths (amends 8).** "No paths outside the plugin's own folder" is the rule for what **we hand over**; it is not a guarantee about what the plugin reads, because VST3 plugins use shared folders (for example Common Files\VST3) and DLL dependencies outside their bundle. Main verifies a plugin path by opening a handle and checking the handle (no check-then-use race). User-added scan folders must be on a local fixed drive and not inside a project, Library or other profile path.

**Host hardening (amends 8).** Job object with kill-on-close; limited-token or low-integrity child where feasible; `SetDefaultDllDirectories` so planted DLLs are not loaded; editor windows run at the host's integrity level. The service captures no host stdout/stderr, and crash dumps are disabled for the host for protected profiles. A profile lock **kills the host** (it does not ask it to close): close editors, drop state blobs, then log out.

**Protocol (amends 9).** Per-slot latency fields in E6 are a protocol version bump negotiated through the ARCH-1 version rule, not a silent addition (unknown fields are refused).

## 14. E3 wiring (DAW-E3a2: effect inserts in the running service)

Builds on sections 3, 7, 8, 12 and the DAW-E3 building blocks (`PluginHandoff.h` HandoffClient, `PluginHostSupervisor.h` HostedSlot, `src/shared/plugins/busNegotiation.ts`). Effects only (instruments + MIDI: 3530c). The engine is stereo, so a slot runs with 2 channels (a mono track's chain is already stereo after pan).

**Protocol 13 (ARCH-1 version rule).** New requests, each refused with "needs protocol 13" on an older negotiated version, strict field lists (unknown fields refused), ids/ranges checked on both sides:
- `pluginSlotAdd { track, slot, path, uid, trusted, container, memoryLimitMb, bypass, mix }` - `track` = graph track id or `@master`; `slot` 0..3 (`MAX_HOSTED_SLOTS = 4` per chain for now; the project keeps up to 16, the rest pass through and the slot says "not running: limit 4 hosted plugins per track"); `path` absolute local `.vst3` path (<= 1024 chars, no quotes, no `..`, no UNC/device prefix; the service re-checks the same rules and that the file exists); `uid` scan record id (`[A-Za-z0-9-]{1,64}` or `-`); `trusted` bool; `container` = `containerNameFor` result (required iff `!trusted`, `^MontageMirage\.[A-Za-z0-9.]{1,50}$`); `memoryLimitMb` 64..8192; `mix` 0..1 finite. Reply at once `{ accepted: true }`; the outcome arrives as a `pluginSlot` event (a host start can take seconds and must not hold the pipe). Adding to an occupied slot replaces it (the old host is stopped first).
- `pluginSlotRemove { track, slot }`, `pluginSlotSet { track, slot, bypass?, mix? }` (`bypass:false` is also the user's "Re-enable" after a crash: it clears the forced bypass), `pluginSlotStatus {}` -> `{ slots: [...] }` (same objects as the event).
- Test hooks only (`--test-hooks`): `pluginSlotKill { track, slot }` terminates that slot's host (crash injection for the in-app check).
- Event `pluginSlot { track, slot, state, reason?, latency, crashes, restarts, hostLate, sanitised, forcedBypass }`; `state` = `starting | ready | refused | crashed | restarted | unavailable | removed`; `reason` is the fixed HostState name (`load-failed`, `layout-refused`, `bad-args`, `launch-failed`, `timeout`, `hung`, `crashed`) plus a short numeric detail, never a path or plugin-supplied text. Counters are also polled through `pluginSlotStatus`; the event is sent on every state change and at most every 1 s while counters change.
- main validates incoming events with the same strict schema (`validatePluginSlotEvent`, counters finite non-negative integers, unknown state refused).

**Where things run in the service.**
- A dedicated **plugin supervisor thread** owns every `HostedSlot` (configure, start, poll, kill, stop): `HostedSlot::start` waits up to 15 s for the host and `poll` sleeps the restart backoff, so neither may run on the pipe/control thread or the audio thread. The control thread hands it commands through a small mutex-guarded queue (bounded, 64) and drains its events into the outbox on the existing tick; no lock is ever taken by the audio thread.
- *As built (cp2b):* "the supervisor" is one thread **per slot** (`mmph::SlotRunner` in `PluginHostSupervisor.h`; at most 16), so a slow start or restart of one plugin never delays another slot's commands; the control thread (`PluginSlots` in `Main.cpp`) owns the runners, publishes/unpublishes inserts and sends the events on its tick. `pluginSlotUnlock {}` lifts the lock gate set by `pluginSlotRemove { all: true }`. A slot added with no clock running reports `pending` and starts when a device or the null clock opens.
- The supervisor calls `poll()` for every slot every ~100 ms. Crash/hang -> `client.forceBypass` (already set by poll) -> event `crashed`; a successful restart -> event `restarted` with `forcedBypass: true` (the blamed plugin stays bypassed until the user re-enables it, section 7); `RestartGuard` limit -> `unavailable` (slot stays dry).
- Device (re)open with another buffer size or sample rate: the supervisor reconfigures and restarts each slot (new region generation), slots keep their bypass/mix; while restarting they pass the dry line.
- `setGraph` dropping a track removes its plugin slots (event `removed`); main re-adds on the next sync.

**Engine hook (RtEngine, audio thread).** Per chain (`kMaxTracks` tracks + master) 4 `std::atomic<PluginInsert*>`; `PluginInsert` = `HandoffClient` + a fixed block adapter, allocated and pinned on the supervisor thread, published with release ordering only after the host is ready (before that the slot is absent = pass-through). Position: after the built-in C8 chain (`Chain::process`, unchanged), before the fader, in both the insert and the routed path, in slot order. The adapter exists because the engine cuts a callback block into segments at command times and loop ends while the handoff needs full blocks of `blockFrames` (= the device buffer size): input is accumulated into a fixed `blockFrames` buffer; when it is full, `HandoffClient::process` runs on it in place and the result becomes the next output buffer. So the slot's latency is exactly `2 x blockFrames` (adapter + handoff), constant whether or not blocks are split, and reported as `latency` (plus the plugin's own reported latency, clamped). Dry/wet and user bypass (C8 controls) are applied inside `HandoffClient` with its existing 32-sample glide: target = `haveWet && !forceBypass && !userBypass ? mix : 0`, blend against its same-latency dry line, so bypass never changes alignment. Removal: the pointer is set to null, the object is freed by the supervisor only after the engine finished 2 more blocks (or no device runs). No allocation, lock, wait or system call on the audio thread except the existing `SetEvent` wake-up of the handoff. Multicore (DAW-MC2): a track renders on exactly one thread per block, so a slot has a single caller.

**Known limit until DAW-E6 (PDC).** Live playback of a track with a hosted plugin is late by the slot latency (2 blocks; ~21 ms at 512 frames / 48 kHz); export is aligned (lockstep, below). The slot shows its latency; E6 compensates it.

**Main: from plugin key to launch.** The renderer only sends `{ chain, slotId }` edits of the E4 slot model (`setPluginSlots`, one undo step, `musicStudio` gate). Main's audio sync (where `setInsert` is sent today) diffs each chain's `pluginSlots` against what the service runs and sends add/remove/set. For an add, main: (1) looks the plugin up in the profile's scan cache by format + uid (never a renderer-supplied path); refused if missing, quarantined, blocked, or the cache entry is not `ok`; (2) re-verifies the binary by opening a handle and checking the handle's final path, size and mtime against the cache entry (no check-then-use race; a changed file needs a rescan); (3) runs `loadDecision` (src/shared/sandbox/policy.ts) with the project's protection/policy and the session's protected-unlock state; refused -> slot notice with that reason, nothing sent; (4) runs `negotiateBus('stereo' or the track's layout, 'effect', entry layouts)`; refused -> notice with the message; adapted -> the slot shows the adaptation notice; (5) sends `pluginSlotAdd` with `trusted = launch.sandboxed === false` and the container name. Sandboxed plugins are refused by the host today (LPAC load, 3530b): the event reason `load-failed` is shown as "This plugin cannot run in the sandbox yet" with the Trusted elevation hint. Nothing about protected projects reaches the service except audio: no project path, no names (the event carries only track id + slot index; the UI resolves names).

**Renderer.** Insert strip gets a "Plugins" row (shared components, `Insert plugin...` command in the registry, context menu: Bypass, Dry/Wet, Re-enable, Remove). Crash notice: one toast per crash naming plugin + track (`notify`), slot text "Bypassed after a crash - Re-enable". Status per slot from a small `plugins` store fed by the `pluginSlot` events relayed by main (`audio:pluginSlot` event channel, editor window role only).

**Offline render / export (section 12).** A render session starts its own hosts for the chains it renders (`HostedSlot` per slot, lockstep via `HandoffClient::processLockstep`, block = the render pull size, deadline 2 s per block). Host death or timeout fails the render with `plugin failed: <track id> slot <n> (<reason>)`; main turns it into a visible error naming plugin + track. A slot the user bypassed (or that is force-bypassed) at render start is rendered dry (same as playback) and listed in the render reply's `bypassedPlugins: [{ track, slot }]`; the export report lists it ("<plugin> on <track> was bypassed"). Offline output is aligned (lockstep has no handoff latency).

*As built (cp4):* `renderOffline` takes each live slot's launch spec (`PluginSlots::forRender`): bypassed, force-bypassed, refused or unavailable slots are listed in the reply's `bypassedPlugins: [{ track, slot }]` (plus `plugins: <hosts started>`); every other slot gets its own `SlotRunner` with `offline = true` (block `kMaxBlock` at the render rate, binary pinned again by size/mtime, no restarts), started on its own thread. Until all of them are ready, `renderPull` answers `{ frames: 0, preparing: true }` (main asks again every 25 ms, gives up after 30 s; a refused host fails the render). `PluginInsert::prepareLockstep` sends each engine segment in lockstep (`processLockstep` with a deadline-aware wait, 2 s per segment), applies the slot's mix against the dry segment, and reports `failed()`; `OfflineRender` then fails the render with `plugin failed: <track> slot <n> (no answer)`. Main words it as "<plugin> on <track> stopped responding, so the render failed. Nothing was saved..." and adds "<plugin> on <track> was bypassed, so this render does not include it." to the job's warnings (the export report). Plugin latency compensation in the render is not needed for the stub (0) and follows with DAW-E6 PDC. Tests: `mm-plugin-engine-test` offline case (0.5 x / 0.75 x reference exactly aligned, host killed mid-render -> failure in ~2.3 s), `test/native/pluginSlotService.test.ts` render case, `test/pluginRenderReport.test.ts`.

**Security recap.** New IPC surface: renderer -> main (`plugins:insert*` editor role, `musicStudio`, ids validated with `isMusicId`, no paths), main -> service (protocol 13, strict schema), service -> host (unchanged command line + region). The host still receives no key material, no project/media path, only the plugin path. Profile lock: main sends `pluginSlotRemove` for every slot (the service kills the hosts, section 12) before logout.

**Review (senior-engineer, sonnet, 2026-11-11): approve with changes. All accepted, amending the text above:**
- *Never blocked behind a start.* `HostedSlot` gets a per-slot abort event: the ready wait in `start()` and the restart backoff wait on it (no plain `Sleep`), and the control thread may signal it at any time; the supervisor then kills and stops the slot. Only the supervisor thread touches the process/job handles (no cross-thread `kill`). Lock: `pluginSlotRemove { all: true }` sets a lock gate (later adds refused, queued adds cancelled), aborts every slot, and each slot answers `removed`; main waits for all `removed` events (bounded 3 s) before logout, otherwise it stops the audio service (the job objects kill the hosts).
- *Restart retries go through the guard.* `poll()` also handles a slot whose restart failed (timeout / launch-failed): it schedules the next attempt through `RestartGuard`, so the limit leads to `unavailable` instead of a silently dead slot. Backoff is a deadline checked on each poll, not a sleep.
- *File swap race closed.* `pluginSlotAdd` carries `size` and `mtimeMs` from the scan cache entry; the service opens the plugin binary with read sharing only (no write/delete sharing), compares size and mtime by handle, and holds the handle for the host's lifetime. Path rules: `..` checked per component, control characters refused, reparse points refused (`FILE_ATTRIBUTE_REPARSE_POINT` on the opened file), final path by handle must equal the requested one.
- `pluginSlotAdd` carries `protectedProfile` (host crash dumps/WER off for protected profiles, section 12).
- Every slot has an `epoch` (incremented on each add/replace) echoed in every event; main ignores events whose epoch is not the slot's current one.
- No device open: the slot is `pending` (configured, no host) until a device or the null clock opens; `blockFrames` = the device buffer size, `rate` = the device rate.
- `PluginInsert` is a view (the slot's `HandoffClient` + adapter buffers, owned by the supervisor's slot object); `HandoffClient` gets an atomic `mix` and a user `bypass` separate from `forceBypass` (`bypass:false` from the user also clears `forceBypass`).
- Adapter and handoff dry line are cleared on locate/loop wrap commands the engine already knows (no stale block played later); a chain with plugin slots is never skipped as silent, so the slot keeps draining (tails are not cut).
- Retirement counts the engine-wide `blocksDone`, not the client's own block counter.
- At most 16 running hosts per service (`pluginSlotAdd` refused with "too many hosted plugins"); hosts start one at a time. One process per slot is deliberate (sandbox containers are per plugin + hash; grouping is 3566-DAW-E6b).
- Main re-sends every slot after a service restart/reconnect; one audio-sync owner (the main window's music session).
- Export: the plugin's reported latency is compensated in the offline render (pre-roll the chain by the reported latency and drop that many frames); the render recipe/cache key includes slot uid, mix, bypass and state hash. The 2-block live preview offset stays the documented limit until E6.

## 15. Editor windows (DAW-E5)

Builds on section 2 ("the host owns the native window of each plugin editor") and section 8. No new window framework: the editor is one more kind (`pluginEditor`, reserved in `FUTURE_KINDS`) handled by main with the UI13 placement rules (`clampBounds`, display-change re-fit, `mayWrite`/`mayRestore`).

**Surface.** The editor is a top-level native window created by `mm-plugin-host` for its own plugin (one plugin per host, so one editor per host). It is never parented into an Electron window: cross-process parenting across integrity levels (LPAC/low-integrity host vs. the app) is refused by Windows and would let the plugin draw over app content. The renderer never receives an HWND, a plugin handle or a process id. The window title is set by the host from a string main passes ("<plugin name> - <track name>"; a protected or locked project gets "Plugin editor" only).

**Docked and detached.** A native editor cannot live inside a React panel, so "docked" means *parked*: the native window is hidden and the editor is listed in the music dock's "Plugin editors" list (plugin, track, Show, Close). "Detached" means the native window is shown, movable to any monitor. Show/park/close map onto the UI13 verbs (pop out / dock / close). Closing or parking never unloads the plugin or touches audio: the host keeps processing.

**Identity and layout.** An editor is keyed by `pluginEditor:<chain>:<slotId>` where chain is `master` or `t.<trackId>` (both opaque music ids, validated with `isMusicId`; no names). Placement is kept per profile in a separate file `plugineditors.json` (`{ version: 1, editors: [{ key, state: 'detached'|'parked', bounds, displayId }] }`, max 64 entries, unknown fields and keys dropped), written under the same rules as `windows.json` (never in decoy or locked sessions) and not written for protected projects (their slot ids stay out of profile files). `windows.json` is not changed. On project open, an entry is restored only if its slot exists in that project and the slot can host (not missing/corrupt/newer); bounds are clamped with `clampBounds` to the current displays, so an editor saved on an unplugged monitor comes back on screen.

**IPC.** Renderer -> main: `plugin:editor:open|park|close|list` (editor window role only, `musicStudio` gate, key validated, refused when locked). These are NOT in any view allowlist: `VIEW_AUDIO_INVOKE` stays `['audio:transport']`, so a detached view (and the editor itself, which is not a web page) cannot reach them. Main -> service -> host: `editorShow{bounds,title}`, `editorHide`, `editorClose`, and host -> service -> main `editorBounds{rect}` / `editorClosed{reason}` / `editorUnavailable{reason}` (versioned, unknown fields refused, rect values checked finite and clamped by main before use or storage). The host only shows an editor at bounds main gave it; a host-reported rect is treated as untrusted input.

**Lock, logout, stop.** On lock/logout main closes every editor first (as part of `closeViews`), then the host is killed per section 12. The editor list in memory is cleared; nothing about open editors is written while locked. Service stop or host crash closes its editor and the entry is marked parked (the slot shows the crash notice of section 7).

**Review (senior-engineer, sonnet, 2026-11-10): proceed with changes. Accepted, amending the text above:**
- Entries carry the project record id (the same id the keyring/recents use, no name or path): `{ version: 1, projects: { <projectId>: editors[] } }`, cap 64 editors per project and 32 projects (oldest dropped). Only the open project's entries are restored.
- `closeAll()` never changes what is persisted: the clean-exit save takes its snapshot before `closeViews()` (as `saveLayout()` does at shutdown); lock paths set `locked` before the hook, so `mayWrite` refuses any write.
- Titles: the generic "Plugin editor" title unless the project is positively known to be unprotected and the session is neither decoy nor locked; control and bidi characters stripped, 120 characters max.
- IPC handlers land with the native surface and the UI (follow-up), not before; tests pin that no `plugin:editor:*` channel is in `VIEW_INVOKE`, `VIEW_PANEL_INVOKE` or `PLAYER_INVOKE`. `windows.json` never accepts `pluginEditor` entries.
- `clampBounds` gets the saved `displayId` as preferred display; the display-change re-fit covers parked entries too; host-reported rects are clamped before they are stored. In-memory registry capped and idempotent per key; entries dropped when the slot is removed or the project closes.
- Native follow-up must add: JUCE message loop on the host main thread with processing on a second thread; per-monitor DPI v2 with explicit DIP <-> physical conversion (main works in Electron DIP); resize via the plugin's size constraints, fixed-size editors reported as such; tool-window/owner style so editors stay out of the taskbar/Alt-Tab and do not steal focus on restore; app shortcuts do NOT reach a foreign editor window (documented limit, no key forwarding); on lock the service destroys editor windows before killing the host; host death emits `editorClosed` from the service side. LPAC hosts may not be able to show plugin GUIs (see 3530b).

**Not built yet (staged).** The native editor surface needs the host to link the JUCE GUI modules and run a message loop on its main thread with processing on a second thread, and it needs plugins running in the service (3530a). Until then main reports `editorUnavailable{reason:'host-has-no-editor'}` and the UI says so.

## 13. Open items

- Measure handoff latency and CPU at block sizes 64-1024 (E3/E6); adjust default slot count and run-ahead.
- Choose host command-line/handle passing mechanism (E3); job-object details on Windows.
- Per-slot plugin latency protocol field name (E6).
