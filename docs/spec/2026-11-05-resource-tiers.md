# Resource tiers, hardware classes and engine lifecycle (SA3)

Status: **spec and types only. No scheduling behaviour changes in 1.6.5.** `src/main/scheduler.ts` keeps working as it does now. Types: `src/shared/resources/tiers.ts`.

Sources: `docs/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt`, `docs/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt` (owner 2026-11-04 17:33, "all approved" 17:47), `docs/spec/architecture-readiness.md` (resource tiers and engine lifecycle: APPROVED, SA3).

## 1. What exists today [repo]
- `src/main/scheduler.ts`: one app-wide budget for CPU threads, memory and GPU encoder sessions. Work requests a grant (`Want`: lane, priority, threads, memMB, gpu, gpuMemMB) and waits until it fits. Priorities: `interactive`, `normal`, `background`. Interactive work keeps a reserve (2 threads, 512 MB). Global default: 4 threads, 2048 MB. Lanes: probe, thumb, work, segment, encode, bench, index.
- Encoder sessions per GPU vendor are hard-coded: `SESSIONS = { nvenc: 3, qsv: 2, amf: 2 }`, with a fallback of 2. See `limits-register` L-09 for the planned change.
- `src/shared/perf.ts`: performance modes (auto, balanced, max, custom) and `Budget`/`GpuInfo` types.
- `src/main/hardware.ts`: GPU and encoder detection and format tests.
- Preview quality Full / Half / Quarter / Auto (Auto steps down on dropped frames); panel and extract proxies.
- Audio: the JUCE audio service runs as its own process and is started lazily (never started for a video-only project). It does not take grants from `scheduler.ts`.
- Local AI runtime: ONNX Runtime WASM, CPU only (`src/main/index/ortRuntime.ts`).

## 2. Priority tiers
Five tiers, lowest number first. A higher tier may pre-empt a lower one's *queue position*, never its correctness: a cancelled background job must leave no partial output.

| Tier | Name | Work | Waits on `scheduler.ts`? |
|---|---|---|---|
| 1 | Real-time audio | Audio render thread, device I/O, xruns-sensitive playback and monitoring | **Never.** It has reserved resources and its own process. |
| 2 | Live output and recording | Live capture, live output, recording that must not drop frames | **Never.** It reserves its encoder session and memory before it starts. If it cannot, it says so; it does not queue. |
| 3 | Interaction | Input handling, UI state changes, short synchronous work the user is waiting on | Only for the reserve it already has (it always gets the reserve). |
| 4 | Interactive preview and normal jobs | Preview frames, thumbnails the user is viewing, ordinary conversions and montage segments | Yes (`interactive` / `normal`). |
| 5 | Background | Background export and convert, library analysis, AI jobs (optional), benchmarks | Yes (`background`). Lowest; held back while higher tiers are waiting. |

Mapping to the addendum's six-level list: its "interaction" is tier 3, "interactive preview" is tier 4, "background export/convert" and "optional AI" are both tier 5 (AI is ordered after export inside tier 5 by the job queue). This keeps five tiers, as the goal of SA3 states.

Rules:
- Tiers 1 and 2 never wait on `scheduler.ts`. They are allowed to fail with a clear message instead of waiting.
- A tier-5 job may be paused, not just delayed, when tiers 1–3 need its resources. Pausing writes a resumable checkpoint (see `render-plan` resume manifest).
- AI and upscale jobs run at tier 5 with a VRAM budget (section 4). They never run above real-time audio or live output.
- Export always produces full quality. Playback may skip operations marked expensive (SA1 registry, user setting); export may not.

## 3. Hardware classes
Classes are defined by **measurement** on named machines in the 1.6.25 hardware matrix, not by promises. Until that matrix exists, the classes are placeholders with no performance claim.

| Class | Meaning (to be measured) |
|---|---|
| basic | No discrete GPU, or integrated GPU; few cores. Core features must work here. |
| midrange | Discrete GPU with a working hardware encoder, 8+ GB RAM. |
| high-end | Workstation-class GPU and RAM. |

Rules:
- Advanced hardware is an advantage, never an entry requirement. Every core feature works on `basic` through the CPU/FFmpeg path.
- Classes choose defaults (preview quality, concurrency, VRAM budget). A user can always override them.
- The class is derived from `hardware.ts` detection plus the measured results. It is recorded in the capability register with the three columns (vendor specification, detected, tested).

## 4. Memory and VRAM budgets
- System memory budget: scaled to total RAM (never more than a fixed share, leaving room for the OS and other apps). The current global budget (2048 MB) is the default for `basic`.
- VRAM budget: per GPU, from detection. Jobs ask for `gpuMemMB`; the scheduler refuses a grant that would exceed the budget (existing check in `scheduler.ts`, per GPU).
- Tiled and out-of-core jobs size their tiles from the free VRAM at start, not from a fixed number (see `limits-register`, frame memory rows).
- Preflight (SA2 render plan) computes RAM, VRAM and disk before a job starts. A job that does not fit is refused with the numbers shown.

## 5. Encoder sessions
- A session is acquired **on demand**, when an encode actually starts, and released when it ends.
- The per-vendor count is a ceiling reported by the driver or vendor documentation (NVIDIA: 8 sessions per system on GeForce per SDK 12.2 note), not a guarantee. Other applications may hold sessions.
- On allocation failure: try the next hardware encoder, then software (x264/x265), and show a notice. A job never fails silently because a session was unavailable.
- Reservations: a tier 2 (live/recording) job reserves one session before it starts and keeps it until it stops. Tier 4–5 encodes may not take the last reserved session.

## 6. Engine lifecycle
- **Lazy start:** a component starts when a feature needs it (audio service on first audio use; AI runtime on first AI job; GPU context on first GPU use).
- **Idle shutdown:** a component with no work and no open project that needs it stops after an idle timeout. Timeouts are a setting, with a default chosen by measurement.
- **No idle GPU contexts or background processes without purpose.** A context is created for a job and released when the job ends.
- **Shared decode and caches:** where security allows. Caches are **per profile**; nothing is shared across profiles. Protected media and their caches stay in private storage (`privateRender.ts`), never shared.

## 7. Thermal and battery awareness
- On battery or in a power-saving mode, tier 5 concurrency is reduced and AI jobs are paused rather than run at full speed. Tiers 1–2 are not reduced.
- Thermal throttling is detected from measured job speed (dropped frames, export throughput drop), not from vendor sensors, because sensors are not portable. Detection is a later measurement task, listed in the hardware matrix.
- Battery and thermal state are inputs to the class defaults in section 3; they never override a user's explicit setting.

## 8. Reuse, not rewrite
This design reuses: `hardware.ts`, `perf.ts` modes, preview Auto quality, the proxies, and `scheduler.ts`. The changes it implies later are: tier field on `Want` (the existing `priority` maps to tiers 3–5), per-vendor session counts read from detection (limits register L-09), and lifecycle timers on the audio, AI and GPU components.

## 9. Not in SA3
- No change to `scheduler.ts` behaviour, no new process, no new IPC.
- No shared cross-process GPU resource system (deferred; see `architecture-readiness.md`).
- No 16K/32K offline pipeline (deferred).

## Related
[Colour policy](2026-11-05-colour-policy.md) · [Limits register](2026-11-05-limits-register.md) · [Render plan](2026-11-05-render-plan.md) · [Rendering architecture](2026-11-04-rendering-architecture.md)
