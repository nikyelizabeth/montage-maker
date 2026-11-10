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
