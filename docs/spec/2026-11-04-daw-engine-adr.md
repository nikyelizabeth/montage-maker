# ADR: DAW audio engine (task DAW-B0, release 1.6.5)

Date: 2026-11-04 · Status: accepted for 1.6.5 development, with open items listed below.

Authority: `docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt` (sections 2, 3, 4, 5, 7), `docs/spec/2026-11-04-workspace-lifecycle.md`, owner principle "ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK".

## 0. How the facts in this ADR were obtained

The unattended run has no network. The planner fetched the licence pages on **2026-11-04 15:05 PT** and saved the quoted clauses in `planning/roadmap/AUDIO-LICENCES-2026-11-04.md`. Everything marked "read 2026-11-04" below comes from that file. Items that file marks "Not fetched" are **open questions**, not facts, and are listed in section 9. Nothing here is legal advice; the owner must read the final licence text before purchase.

**Toolchain check (this machine).** `node --version` returned v24.17.0. The checks `where cmake`, `where cl` and `cmake --version` were refused by the unattended permission mode, so **CMake and Visual Studio Build Tools are unverified on this machine**. Task DAW-B1 must verify them first (`cmake --version`, locate `cl.exe`/`vswhere`) and, if missing, use the fallback in section 6 instead of blocking.

## 1. Requirements (from addendum section 4)

Native real-time engine in a separate process; sample-accurate MIDI; plugin graph with VST3 first; multitrack recording; plugin delay compensation; deterministic offline render; Windows (ASIO + WASAPI) first, macOS and Linux supported by design; headless/null-device test tooling; proprietary, commercially sold; no copyleft binding the app; prefer a proven core over writing a DAW engine from scratch.

## 2. Options evaluated

| Option | Licence (source, read date) | Fit | Verdict |
|---|---|---|---|
| **JUCE 9** | JUCE 9 EULA, published 17 Jun 2026, page modified 20 Aug 2026, https://juce.com/legal/juce-9-licence/ (read 2026-11-04). Tiers by revenue "over the previous 12 months": Starter up to $20,000 free; Indie up to $300,000, $40/month or $800 perpetual per user; Pro no limit, $175/month (12-month minimum) or $3,500 perpetual per user; Educational non-commercial. §1.9: "we grant you a worldwide, non-exclusive, non-transferable, licence to Distribute and sell Products". | Audio device layer (WASAPI, ASIO hook, CoreAudio, ALSA/JACK), MIDI I/O, `AudioProcessorGraph` with latency reporting, VST3 (and AU/LV2) plugin hosting, headless use. Proven, C++, all three OSes. | **Chosen** as the core library inside the native service. |
| **Tracktion Engine** | README, https://github.com/Tracktion/tracktion_engine/ (read 2026-11-04): "covered by a GPL/Commercial license"; "multiple commercial licensing tiers"; "Although Tracktion Engine utilises JUCE, it is not part of JUCE nor owned by the same company." Commercial price **not fetched**. | Complete DAW model (tracks, clips, tempo, automation, recording, plugin delay compensation, render). | **Rejected for 1.6.5**: GPL-3.0 option cannot be used in a closed app; the commercial price is unknown; it would add a second commercial licence on top of JUCE and impose its own project model, which conflicts with the app's single project format (`ops`/undo, autosave, encryption). Revisit only if the owner asks (section 9). |
| **miniaudio** (+ own graph, VST3 SDK) | Believed public domain / MIT-0; **not fetched**. | Small single-header I/O; no ASIO, no plugin hosting, no MIDI device layer on every OS. | **Fallback only** (section 6). Too much engine code for the requested feature set. |
| **RtAudio / PortAudio** | Believed MIT-like; **not fetched**. | I/O only (ASIO, WASAPI, CoreAudio, ALSA, JACK). No graph, MIDI scheduling or plugin hosting. | Rejected: JUCE covers I/O plus the rest in one dependency. |
| **Rust stack (cpal + own graph)** | cpal believed Apache-2.0/MIT; **not fetched**. | Memory-safe I/O, but no mature VST3 hosting, no ASIO without the same Steinberg SDK, and a second toolchain beside Electron/Node and the C++ SDKs that VST3 needs anyway. | Rejected: more custom engine work and a new toolchain, with no licence benefit that outweighs it. |
| **Thin engine ourselves on a device library** | n/a | Full control, no fees. Plugin delay compensation, MIDI timing, recording robustness, VST3 hosting would all be written and debugged by us. | Rejected as the main path: the addendum says to prefer proven cores; contradicts that criterion without a hard constraint. Used only as the fallback shape. |
| **Web Audio in the renderer** | n/a | Contradicts the requirement that the UI must not host the audio thread; no VST3. | Rejected. |

Comparison against the addendum list for the chosen option (JUCE inside our own service; "our code" = graph glue, project mapping, IPC):

- Feature coverage: device I/O, MIDI, graph, VST3 hosting, latency reporting are in JUCE; tempo map, clip scheduling, recording-to-disk, render loop are our code (smaller than a full DAW engine).
- Performance: native C++ callback, lock-free queues are ours to implement (section 5).
- Electron integration: separate process, section 4. No node-addon in the Electron process, so a native crash cannot take down the UI.
- Platforms: Windows tested; macOS and Linux **planned, untested**.
- Sample-accurate MIDI: JUCE `MidiBuffer` carries per-block sample offsets; our scheduler fills it. Verified only when task B3 tests pass.
- Plugin graphs / PDC: `AudioProcessorGraph` supports latency compensation; we must test it (task 1.6.8+).
- Recording: ours, via a lock-free FIFO to a disk thread (1.6.6+).
- Offline render: same graph driven by a non-realtime loop (task B8), headless.
- Testing: JUCE supports running without a device; our null-device mode and golden files are required (section 7).
- Maintenance/security: large C++ dependency, updated by us on a schedule; plugins and native code treated as untrusted (section 5).
- Build/CI cost: CMake + MSVC on Windows; macOS/Linux runners needed later.

## 3. Licence position and transitive dependencies

**JUCE.** Development under JUCE Starter is free while revenue received over the previous 12 months is under $20,000. Quoted constraints: §1.10 "you must immediately cease development and Distribution of a Product unless you purchase" perpetual seats if a subscription lapses; §1.17 the Framework may not be sold or distributed on its own; §2.3 forbids putting the Framework under open-source licences that require disclosing source. We ship our own proprietary service only, so §2.3 and §1.17 are not violated provided the JUCE source is not redistributed. §10.2: JUCE may publicise that we use it (opt-out by emailing info@juce.com). No splash screen requirement is stated on the page read. The page does not mention an AGPL option and we **do not rely on one**.

**Rule:** we never build against JUCE's GPL/AGPL terms and never link anything GPL into the service.

**VST3 SDK.** https://github.com/steinbergmedia/vst3sdk/blob/master/LICENSE.txt (read 2026-11-04): MIT License, copyright Steinberg Media Technologies GmbH; the copyright and permission notice must be included in all copies. The VST trademark and logo are not covered by that file; Steinberg's separate usage guidelines were **not fetched** (open item). SDK release number not recorded in the source file (open item: pin the tag when B1 vendors it).

**ASIO SDK.** Not fetched. Believed dual GPLv3 / proprietary Steinberg agreement; unverified. Consequence: ASIO ships **only** if the owner signs Steinberg's agreement; WASAPI needs none. Until then the UI shows "ASIO not available in this build" (task B2 rule).

**Transitive dependencies for the chosen option:** JUCE modules used (audio_basics, audio_devices, audio_formats, audio_processors, core, events, data_structures, dsp); VST3 SDK (MIT); ASIO SDK (pending); platform system libraries (Windows: WASAPI, MM; macOS: CoreAudio/CoreMIDI; Linux: ALSA, optionally JACK). Exact versions are recorded in `docs/THIRD-PARTY-AUDIO.md` when vendored (B1). Audio file encoders (FLAC, MP3, etc.) are **not** decided here; ADR for those goes with the export task.

## 4. Engine boundary (process model)

- Electron **main** supervises exactly one native audio service process (`native/audio-service/`, C++/JUCE). The **renderer never talks to the audio service**; the renderer calls main through the existing guarded IPC, and main relays validated requests. The service lifetime is independent of any window or workspace: a workspace switch never restarts or stops it, never stops a recording, never disturbs plugin state or an export (workspace-lifecycle spec).
- The service is started **lazily** when a music workspace needs it; video-only startup never starts it, probes devices or scans plugins. If it is missing or fails, video features are unaffected.
- **Transport:** a local Windows named pipe (per-launch random name, ACL limited to the current user); Unix domain socket on macOS/Linux (planned, untested). Alternative considered: child-process stdio (simpler, no name to guess, but blocks sharing with a future plugin-host child) and localhost TCP (rejected: reachable by other local software).
- **Protocol (recommendation):** length-prefixed frames, **JSON control messages** with a protocol version in the handshake, plus a binary frame type reserved for bulk PCM chunks and render output. Why: JSON is easy to validate on both sides, debuggable, and control traffic is small; bulk audio is never JSON. A `src/shared/audioProtocol.ts` is the TS source of truth; the native side validates the same schema (generated header or shared JSON schema, B1 to pick). Unknown types, oversize frames, wrong version, NaN/Infinity are rejected on both sides.
- **What the service may receive:** transport/graph/device commands; MIDI events; decrypted PCM chunks for protected media, sent by main and **held only in memory**; sanitised project-relative asset identifiers resolved by main (never raw user paths).
- **What it may not receive:** profile keys, tokens, environment secrets (explicit env allow-list, arguments built from constants); paths into protected areas, other profiles' files or the stable install's data. Main checks any path before it reaches the service.
- **Protected media / render output:** protected media is streamed by main as decrypted PCM chunks held in memory, **never written as plaintext temp files**. Render output is returned to main, which encrypts it; the service writes no plaintext files for protected projects. Unprotected scratch files (recording takes) go under an app-owned isolated folder, and the recording-recovery design (1.6.6) must address profile lock.
- **Crash/restart:** main pings the service on an interval; no reply within the timeout means kill and restart with exponential backoff, a limit of N restarts in M seconds, then an "engine unavailable" state (values chosen in B1). After restart main re-sends the graph from the project; the UI shows "engine restarted". Quit and profile lock/logout shut the service down cleanly; no orphan process.
- **Real-time rules (audio callback):** no allocation, no locks, no I/O, no logging, no unbounded loops. Control reaches the callback through a lock-free single-producer command queue or an atomically swapped immutable snapshot of the graph; the callback reports underruns through atomics. Disk reads/writes happen on separate threads via FIFOs.
- **Push rates:** meters and playhead pushed at a fixed cadence (proposal: 30 Hz coalesced, latest value wins); state changes event-driven; the renderer never polls per-sample.
- **Plugin scanning** runs in a separate short-lived process (task 1.6.8), never in the audio service or at startup; crashing plugins are quarantined. ~~Plugin editors run in the service process until a separate plugin-host process is justified; that decision is deferred to 1.6.8 with its own review.~~ **Superseded 2026-11-05 (DAW-E1):** plugins and their editors run in a separate plugin-host child process supervised by the service; see `2026-11-05-plugin-host-design.md`.
- **Logs** never contain project names or paths of protected media.

## 5. Security notes

Native code and plugins are untrusted failure surfaces: validated IPC messages in both directions; path sanitisation done by main; no key material in the service; no plaintext temp media for protected content; plugin scanning in a separate process; the service runs with user rights, not elevated; locked/hidden/decoy content never appears in the service's state, logs or any notification.

## 6. Build plan and fallback

- **Windows first:** CMake + MSVC build of `native/audio-service/`, produced by `npm run build:native` (B1), shipped through electron-builder `extraResources`, signed with the app. WASAPI (shared, exclusive) from JUCE; ASIO conditional on the Steinberg agreement.
- **macOS and Linux: planned, untested.** CoreAudio/CoreMIDI; ALSA, JACK, PipeWire (via ALSA/JACK compatibility) as supported by JUCE. No runner or hardware has run these; the feature matrix says so.
- **If the C++ toolchain is missing** on the dev machine at B1: install Visual Studio Build Tools and CMake (owner action, listed in the B1 report) or, as a temporary path, build the headless protocol service against the same JSON protocol with the toolchain-free options available (a Node-based stub is allowed **only** to test the supervisor, labelled as a stub, never counted as the engine). A miniaudio-based I/O implementation is the licence-free fallback for device output if JUCE cannot be used, accepting no ASIO and no VST3 hosting until the graph is written by us.
- Unverified: the exact JUCE 9 module list that requires the paid tier, and JUCE's build requirements for VST3 on this machine.

## 7. Test tooling

- Headless/null-device mode with an injectable fixed clock; deterministic fixtures for tempo/sample/frame conversion.
- Golden-file render comparisons (WAV bit-exact where the graph is integer-exact; documented tolerance otherwise).
- JS tests skip with a visible "SKIPPED: toolchain/binary absent" message when the binary is not built, never silently pass.
- Fuzz-style tests for protocol validators on both sides.

## 8. Free/Pro capability note (proposal; nothing is gated in 1.6.5)

Per addendum section 5: basic playback, opening and recovering projects, and exporting existing work are **never gated**. Proposed vocabulary, following `Capabilities` in `src/shared/entitlements.ts` (booleans resolved by `capabilitiesFor`): `musicStudio` (workspace visible; free to open and play), `musicRecordMultitrack` (more than 2 simultaneous input channels), `musicPluginHosting` (third-party VST3), `musicAdvancedRender` (stems, batch variants, high-resolution formats). Candidate for Pro: multitrack recording beyond 2 channels, third-party plugin hosting, stems/batch export. Free: music project open/play/recover, 2-channel recording, WAV bounce of the existing project. These names are proposals; nothing is added to `entitlements.ts` or gated in 1.6.5.

## 9. Open questions and Commercial release prerequisites

**Commercial release prerequisites (owner decision 9: plan now, buy later; nothing is purchased by this task)**

| Item | What is needed | Cost / trigger |
|---|---|---|
| JUCE | Starter is usable while revenue over the previous 12 months is under $20,000. Before commercial sale above that: Indie (up to $300,000 revenue) $800 perpetual per user or $40/month; Pro (no limit) $3,500 perpetual per user or $175/month with 12-month minimum. Count of developer seats = people building the product. | Trigger: revenue over the previous 12 months passes $20,000 (or, to be safe, before the first paid sale if it may exceed it). Prices as read 2026-11-04. |
| Steinberg ASIO | Licence agreement with Steinberg before shipping ASIO support (terms **not fetched**). | Trigger: before enabling ASIO in a released build. Cost unknown. |
| VST3 SDK | None for the MIT code; include the MIT notice; check Steinberg's trademark guidelines before using the "VST" name or logo (not fetched). | Before using VST branding in the UI or website. |
| Tracktion Engine | Not needed in this design. | Only if the owner later adopts it: separate commercial licence, price not fetched. |

**Open questions:** (1) ASIO SDK licence text and fee; (2) VST3 trademark/logo guidelines and pinned SDK tag; (3) miniaudio, RtAudio, PortAudio, cpal, CLAP, LV2 licences were not fetched (the ADR does not rely on them except as noted); (4) whether JUCE 9 has any open-source option (not relied on); (5) Tracktion price; (6) CMake/MSVC presence on the dev machine; (7) JUCE EULA §10.2 publicity opt-out decision; (8) audio codec licences (MP3, AAC) for export.

## 10. What tasks 3220-3295 may now assume, in order

1. Language and engine: **C++17 or later with JUCE 9** in `native/audio-service/`; JUCE source is vendored/fetched at build, never redistributed.
2. Build tool: **CMake + MSVC** on Windows, driven by an npm script; verify the toolchain first (not verified on this machine).
3. IPC: named pipe (Windows), length-prefixed frames, versioned **JSON** control messages, reserved binary frame type for PCM; validation on both sides; `src/shared/audioProtocol.ts` is the TS source of truth.
4. Device library: **JUCE audio_devices** (WASAPI shared/exclusive on Windows). ASIO only after the Steinberg agreement; otherwise "not available in this build".
5. Plugin format: VST3 first via the JUCE hosting classes with the MIT VST3 SDK, scanning in a separate process (1.6.8).
6. Licence prerequisites: JUCE Starter for development; the purchases in section 9 before commercial release; nothing is bought now.
7. Platforms: Windows tested; macOS/Linux **planned, untested**.
8. The service is lazy, supervised by main, never given keys, never writes plaintext protected media.

Queue-file assumptions: the queue files 3220-3295 were grepped for engine, language and IPC assumptions (JUCE, Tracktion, miniaudio, Rust, ASIO). Only 3230 mentions ASIO, conditional on this ADR, which is consistent. **No queue file was edited.**
