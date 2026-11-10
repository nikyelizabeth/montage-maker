# Audio engine ownership (Montage Mirage)

**Id:** ARCH-audio-engine-ownership-review  
**Date:** 2026-11-09  
**Status:** investigation complete — **no implementation** authorised by this document  
**Audience:** owner, Foundations (3514q / 3599f), multicore (3515/3516), Runtime/SDK counsel  
**Related:** `docs/spec/2026-11-04-daw-engine-adr.md` (accepted for 1.6.5), `docs/DAW-AUDIO-SERVICE.md`, `native/audio-service/README.md`, `planning/adr/ADR-003-montage-audio-engine.md`, `docs/THIRD-PARTY-AUDIO.md`, `planning/roadmap/ADDENDUM-ENGINE-PRIORITIES-2026-11-07.txt`

This is an architectural feasibility review of whether Mirage should evolve toward an “independently owned Montage Audio Engine” using JUCE (and other libraries) only for lower-level functionality. Goal: meaningful **technical and business** advantage — not ownership for its own sake. Project formats and `native/` code are **not** changed here.

---

## 1. Executive recommendation

| Category | Verdict |
|---|---|
| **KEEP + formalise interfaces** | **Chosen.** The real-time graph, transport, mixer, inserts, recording rings, clip playback, offline render, and most MIDI scheduling are already **Montage-proprietary** (`mmrt::*`, ~8.0k lines in `native/audio-service/src`). JUCE is a **device I/O + utilities** layer inside an already-separate process. Formalise those Montage surfaces as the audio part of Montage Runtime / Fabric (ADR-002). |
| **REPLACE selected JUCE parts** | **Defer** unless a measured gap appears (device recovery, buffer sizes, cross-platform I/O). Replacing WASAPI/MIDI device glue with miniaudio/RtAudio would not buy graph ownership — we already own the graph. |
| **Adopt Tracktion Engine** | **Not applicable / reject.** Tracktion Engine is **not** a dependency today (confirmed §2). Re-adopting it would add a second commercial/GPL-risk licence and a foreign project model on top of JUCE — already rejected in the 2026-11-04 ADR. |
| **Independently licensed audio SDK soon** | **Defer** until counsel answers Runtime/SDK questions (§8) and the product has traction. Shipping an SDK is a **business** decision; the technical split (service process, no Electron in the engine) already exists. |

**Bottom line:** Mirage already has a proprietary audio engine. The high-value work is **stable contracts + multicore + plugin hosting + Combined reliability**, not a green-field rewrite or Tracktion adoption.

---

## 2. Tracktion Engine — verification (manager pre-check)

| Check | Result |
|---|---|
| `native/audio-service/src` | No `tracktion` / `tracktion_engine` |
| `native/audio-service/CMakeLists.txt` | Links only `juce_core`, `juce_events`, `juce_audio_basics`, `juce_audio_devices` |
| `package.json` | No Tracktion package |
| `native/third_party/` | Only **JUCE** (ASIO SDK is gitignored / `MM_ASIO_SDK_DIR`, not committed) |
| Repo mentions of “Tracktion” | Docs (rejected), and **vendored JUCE** helpers: `TracktionMarketplaceStatus` (unused module), `PluginHostType` enum labels, CHOC headers credited to Tracktion Corp (ISC) inside `juce_javascript` — **none linked by mm-audio-service** |

**Item 4 re-scope (per manager):** compare **keep in-house engine behind stable Montage interfaces** vs alternatives — not “retain vs replace Tracktion.”

Historical decision: `docs/spec/2026-11-04-daw-engine-adr.md` §2 rejected Tracktion for GPL/commercial cost and project-model conflict. `docs/THIRD-PARTY-AUDIO.md` row: “Tracktion Engine (rejected for now) … Redistributed: No”.

---

## 3. What is proprietary vs dependency-provided

### 3.1 Montage-owned (proprietary) — core engine

| Area | Location | Notes |
|---|---|---|
| Graph model + immutable publish | `RtEngine.h` — `Graph`, `GraphSpec`, `Controller` | Control thread builds; audio thread never frees |
| Graph execution / mix | `RtEngine.h` — `Engine::render`, `mixGraph`, `fillClip`, … | Lock-free command ring; RT rules in README |
| Transport / playhead / clock | `RtEngine.h` — transport commands, `ClockSnap`, playhead mirrors | Sample-absolute; block-size independence tested |
| Scheduling (clips, loops, locate) | `RtEngine.h` + control commands via `Main.cpp` | Musical→sample conversion owned by callers / future scheduler |
| Routing / sends / buses | `RtEngine.h` — `Track`, `SendTap`, `SendSpec` | |
| Built-in inserts / DSP | `Dsp.h` — `Fx`, `Chain` (Eq, filters, compressor, limiter, gate, delay, reverb) | No JUCE DSP in the production insert path |
| Parameter slots / automation updates | `RtEngine.h` — `ParamSlot`, `ParamUpdate` | Automation **data model** largely in TS project; engine applies lock-free updates |
| Recording rings + monitor | `RecEngine.h` | Header-only, no JUCE; SPSC rings, lost/clipped counters |
| Clip store / audio clip playback | `RtEngine.h` — `ClipStore`, `ClipBuf` | Binary PCM from main (protected media never plaintext on disk) |
| Offline render | `OfflineRender.h` | Private `Engine` instance; deterministic dither/hash |
| Instrument / sampler sources | `SourceHost.h`, `PolySynthSource.h`, `SamplerSource.h`, `SamplerOfflineFeed.h` | Graph source boundary |
| MIDI queues / handoff / ports (Montage) | `MidiQueue.h`, `MidiHandoff.h`, `MidiPortInput.h`, `MidiPortOutput.h`, `MidiInputQueue.h`, `MidiOutputManager.h`, `MidiInputLease.h` | Device open uses JUCE MIDI types in `Main.cpp` |
| RT thread / MMCSS / stall recorder | `RtThread.h`, stall fields on `Engine` | Win32; raises priority above JUCE’s default WASAPI NORMAL |
| Protocol + process shell | `Main.cpp` | JSON pipe, validation, device callback glue |
| Supervisor (Electron main) | `src/main/audioService.ts` | Spawn, ping, restart — **not** in the audio callback |

**LOC (2026-11-09 count):** **8048** non-blank-ish lines across `native/audio-service/src/*` (manager estimate ~8.4k — same order). Largest: `Main.cpp` ~3093, `RtEngine.h` ~1687, `Dsp.h` ~565, `SourceHost.h` ~551, `RecEngine.h` ~389.

### 3.2 JUCE-provided (linked today)

From `native/audio-service/CMakeLists.txt`:

| Module | Role in Mirage | Examples |
|---|---|---|
| `juce_core` | Utilities | `juce::String`, `juce::var`, `juce::JSON`, DynamicObject, File/Time helpers in control path |
| `juce_events` | Message / app loop for console app | Service lifetime with JUCE event machinery |
| `juce_audio_basics` | MIDI message types, buffers, some synth test DSP | `MidiInput`/`MidiOutput` device lists; PolySynth **test** leaf uses ADSR / filter / smoothing |
| `juce_audio_devices` | **Device I/O** | `AudioIODeviceType::createAudioIODeviceType_WASAPI`, `AudioIODeviceCallback`, device open/close/xrun |

Windows system libs via JUCE: **avrt** (MMCSS — also used directly in `RtThread.h`), **winmm**.

**Not linked today:** `juce_audio_processors`, `juce_audio_formats`, `juce_dsp`, `juce_gui_*`, `juce_product_unlocking`, etc.

### 3.3 Planned JUCE addition (1.6.10 plugin hosting)

| Addition | Purpose |
|---|---|
| `juce_audio_processors` (+ VST3 SDK **MIT** 3.8.0) | Host third-party processors; latency reporting for PDC |
| Separate plugin-host process (DAW-E1 design) | Crash isolation; never load untrusted plugins on the audio service UI thread story |
| Notices | `docs/legal/VST3-NOTICES.md` prepared; wired into About only when hosting links |

ASIO: opt-in via Steinberg SDK (`MM_ASIO_SDK_DIR`); shipping builds keep `JUCE_ASIO=0` until `planning/legal/ASIO-EXECUTED`.

### 3.4 Absent or incomplete (Montage must still build)

| Capability | Status |
|---|---|
| Full plugin delay compensation (PDC) across hosted plugins | **Planned** with hosting / multicore fit (EP-1, AE); `getLatency` / `chainLatency` exist for **built-in** insert chains |
| Third-party VST3 hosting in shipping binary | **Not linked** |
| Multicore graph workers | Design+bench **3515**, implement **3516** (1.6.10) — Montage graph, not Tracktion |
| Cross-studio Live / performance capture clock model | North-star / Foundations — contracts, not this engine rewrite |

---

## 4. Ownership map (who owns what)

| Concern | Owner today | Evidence |
|---|---|---|
| Graph execution | **Montage** `mmrt::Engine` | `RtEngine.h` |
| Scheduling (commands, clips) | **Montage** | SPSC command ring; clip fill in engine |
| Transport | **Montage** | `transport` requests → engine; `transportState` events |
| Routing / mixing | **Montage** | tracks/sends/master in `RtEngine.h` |
| Built-in FX | **Montage** | `Dsp.h` |
| Automation application (engine side) | **Montage** | `ParamUpdate` / slots; project automation authored in TS |
| Plugin hosting | **Absent** (JUCE planned) | CMake has no `juce_audio_processors` |
| Latency compensation | **Partial Montage** (insert chain) / **JUCE planned** (hosted plugins) | `Controller::chainLatency` |
| Offline rendering | **Montage** | `OfflineRender.h` same `Engine` class |
| Device open / callback thread | **JUCE** + **Montage** callback body | `Main.cpp` `Engine : AudioIODeviceCallback` → `mmrt::Engine::render` |
| MIDI device enumeration | **JUCE** | `MidiInput::getAvailableDevices` etc. |
| Process isolation from Electron | **Montage architecture** | Separate `mm-audio-service.exe`; main supervises |

---

## 5. Dependencies that could restrict Music / Video / Combined / Live

| Dependency | Restriction | Mitigation already in place |
|---|---|---|
| **JUCE EULA** (Starter / Indie / Pro) | Revenue tiers; §1.17 Framework not sold alone; §2.3 no copyleft wrapping | Ship proprietary service binary; notices; counsel Q on separate Runtime/SDK |
| **ASIO proprietary agreement** | No public ASIO build until `ASIO-EXECUTED` | WASAPI always supported |
| **VST3 trademark** | Attribution / logo rules when hosting ships | `VST3-NOTICES.md` |
| **GPL FFmpeg** | Must stay **sibling process**, never linked into audio service | Already true (`docs/CODEC-LICENSING.md`) |
| **Tracktion Engine** (if reintroduced) | GPL or second commercial licence + foreign project model | **Do not adopt** |
| Electron main supervisor | Runtime extract must keep headless protocol without Electron | Protocol + service already headless (`--headless`) |

Video-only projects **never** start the audio service (`musicStudio` / workspace rules) — preserves the product constraint.

Combined / Live: need **shared time contracts** and orchestration (ADR-002), not a different audio middleware.

---

## 6. Real-time safety, performance, soak evidence (inputs)

Rules (binding): no alloc / locks / I/O / unbounded loops on the audio thread (`native/audio-service/README.md`). `rt_test` fails if `render()` allocates.

Evidence from `docs/benchmarks/pro-readiness-1.6.9.md` (i9-10900K, internal):

| Run | Result | Reading |
|---|---|---|
| 1 h @ **128** frames (after MMCSS + memory lock) | **0 misses / 0 overruns** | Pass bar met |
| 1 h @ **64** frames (quiet PC, improved pacer) | 77 misses / 0 overruns (earlier quiet: 202/0) | Bar not met; stalls phase **schedule** (wake-late); engine busy ≤ ~87 µs |
| Gap classification @64 | Every multi-ms gap **wake-late** (DPC/ISR / timer delivery outside process) | Not engine CPU |
| Real device WASAPI excl. **144** frames, 600 s | 0 device xruns / 0 overruns | Real event-driven callback healthy; **64-frame device untested** on this PC |
| 32-track offline export ×2 | Byte-identical | Determinism held for that fixture |

**Implication for ownership review:** RT pain at 64 frames is **OS wake latency**, not missing Tracktion or needing to rewrite `mmrt`. Multicore (3515) targets **CPU headroom** for heavy graphs/plugins, not replacing JUCE I/O.

Allocations / lock contention: production render path audited allocation-free; control thread uses JUCE JSON freely (allowed). Device recovery: simulated disconnect/reconnect tested; physical unplug partially untested.

Plugin compatibility: N/A until hosting links.

---

## 7. Options compared (re-scoped item 4)

| Option | Technical | Business / licence | Verdict |
|---|---|---|---|
| **A. Keep in-house `mmrt` + JUCE I/O; formalise interfaces** | Already shipped path; soaks + golden offline | Keeps single JUCE commercial relationship; no Tracktion | **Recommend** |
| **B. Progressively replace selected JUCE surface** (e.g. device backend behind `DeviceBackend`) | Possible later; needs parity benches | Could reduce JUCE module surface; ASIO/VST still need Steinberg | **Optional later**, only with measured gain |
| **C. Replace graph with Tracktion Engine** | Would discard ~8k LOC and project mapping | GPL or paid Tracktion + JUCE; model conflict | **Reject** |
| **D. Rewrite I/O on miniaudio/RtAudio and keep `mmrt`** | Large port; lose mature WASAPI/ASIO/MIDI glue | Licence simpler for I/O only; still need VST host stack | **Fallback only** (already ADR §6) |
| **E. Sell/redistribute standalone Montage Audio SDK now** | Technically feasible as headless service | JUCE §1.17 / tier questions; ASIO redistribution; support cost | **Defer** (counsel + traction) |

---

## 8. Licensing — implications for a future independently licensed audio SDK

**Not legal advice.** Engineering questions for counsel (also listed for copy into `docs/legal/LEGAL-REVIEW-PACKET.md` §6.1 — that file was **outside Owns** for this task; questions are recorded here and in the report).

Existing packet already asks Q11–Q16 (Runtime/SDK) from ARCH-platform-readiness. **Additional audio-engine-specific questions:**

17. **JUCE modules actually linked** (`core`, `events`, `audio_basics`, `audio_devices`) vs future `audio_processors`: does hosting VST3 change the redistribution story for a headless Runtime binary sold/licensed separately from the Studio UI?
18. **JUCE bundled third-party** inside linked modules (e.g. platform backends, any ISC/CHOC code pulled transitively if modules expand): what attribution must appear in an SDK licensee’s notices?
19. If Montage publishes an **audio-only** SDK that is “the Framework” in practice (device callback + graph), does JUCE §1.17 (“Framework may not be sold or distributed on its own”) risk applying because JUCE is statically linked — or is a proprietary app binary with notices sufficient?
20. **ASIO:** confirmation that the signed agreement (awaiting countersignature) covers **only** Mirage end-user builds, not OEM/SDK redistribution of ASIO-enabled binaries.
21. Cost/trigger to move from **Starter → Indie/Pro** if Runtime and Studio are separate SKUs sharing one codebase.

VST3 MIT and ASIO status: see `docs/THIRD-PARTY-AUDIO.md`, `planning/legal/ASIO-STATUS.md`.

---

## 9. Cost, migration risk, performance-testing requirements

| Path | Dev / maint cost | Migration risk | Perf gates before any replacement |
|---|---|---|---|
| **Formalise interfaces only** | Low (docs, headers, protocol versioning) | Low — no format break | Existing `test:rt`, `test:native`, soak bars |
| **DeviceBackend abstraction** (still JUCE impl) | Medium | Low if protocol unchanged | Device soak matrix (WASAPI shared/excl, later ASIO); reconnect drills |
| **Replace JUCE I/O** | High | Medium (subtle buffer/xrun behaviour) | Bit-exact or documented-tolerance offline; 1 h soaks @128/64; real-device xruns |
| **Adopt Tracktion / rewrite graph** | Very high | **Critical** — project mapping, Combined, encryption streaming | Forbidden without owner gate; would need full journey + golden suite |

Preserve: every supported project format; protected-media streaming rules; video-only no-spawn; RT isolation tests.

---

## 10. Benchmark + compatibility requirements (before recommending any engine replacement)

Any future proposal to replace JUCE I/O or `mmrt` must pre-register:

1. Quiet-PC 1 h soak @128: ≤2 misses/h, 0 overruns (current bar met).
2. Quiet-PC policy for @64: either real 64-frame device evidence or documented external-DPC limitation (current).
3. `test:rt` allocation guard = 0; bit-exact offline hashes for deterministic fixtures.
4. WASAPI shared + exclusive reconnect; ASIO when legal.
5. When plugins exist: PDC correctness, plugin crash isolation, quarantine.
6. Combined reference journey (3462i) must not regress.
7. No plaintext protected media on disk; no keys in service.

Until those are green on the **candidate**, recommendation stays **KEEP**.

---

## 11. Montage Runtime fit

`mm-audio-service` is **already** a separate process from Electron (named pipe, supervised by `AudioService` in main). It is the natural **Execution Fabric — audio** component (ADR-002):

- No renderer in-process.
- Headless flags for tests.
- Versioned JSON + binary PCM protocol (`src/shared/audioProtocol.ts`).

**Do now (contracts):** treat `mmrt::Engine` / `Controller` / `OfflineRender` / protocol as the owned audio API; keep JUCE behind the process boundary.  
**Do not now:** extract a public SDK, dual-license the engine, or replace JUCE without measurement.

---

## 12. Staged plan (if justified — interface formalisation, not replacement)

1. **This document + ADR-003** — ownership facts and KEEP decision (done by ARCH-audio-engine-ownership-review).
2. **3514q / Foundations** — cite audio Fabric boundary; no Electron in new engine code.
3. **3515 / 3516** — multicore on **Montage** graph; go/no-go from benches.
4. **Plugin hosting** — add `juce_audio_processors` + host process; PDC tests; notices.
5. **Optional DeviceBackend** — only if cross-platform or ASIO integration needs a seam.
6. **SDK extract** — only after counsel + owner SKU decision + reliability/traction gates.

No PRODUCTION MIGRATION of the audio engine is proposed.
