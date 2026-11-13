# Mirage Web — local-first browser editor (architecture)

Status: planning spec (docs only). Groundwork for Phase 0 of
[planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md](../../planning/roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md).
Owner order 2026-11-12 19:34 PT: **Mirage Web first**, then encrypted sync, then Mirage Cloud on AWS.

This document is the detailed design. Overview and phase links:
[mirage-web-and-cloud.md](mirage-web-and-cloud.md). Cloud sync + AWS:
[mirage-cloud.md](mirage-cloud.md).

## 0. Hard rules (binding)

- **Local-first.** Phase 0 keeps projects and media on the user's device. No Mirage Cloud account, no AWS, no upload required to edit.
- **No secrets to servers.** When later phases sync, ciphertext only leaves the device; keys never leave devices except as recovery material the user controls (same recovery-key model as desktop — [docs/SECURITY.md](../SECURITY.md)).
- **No AWS account / deploy / purchase** by agents. Specs and offline mocks only.
- **Licence-clean.** Shipped web code is own / permissive. Any WASM FFmpeg path needs an explicit licence decision before bundling (GPL corresponding-source obligations apply if used). Prefer WebCodecs + own encoders/decoders where possible.
- **Same security vocabulary.** UI says "Private Browsing" / "Private window" and never uses the banned alternative term. Protected media rules from SECURITY.md apply in spirit: no plaintext protected media in shared caches or logs.
- **Honest capability.** Features that need VST3, ASIO, or the native JUCE audio-service stay desktop-only and are never faked in the browser.

## 1. Product intent (Phase 0)

Mirage Web is a **Quick-mode** creative surface in the browser: open/create a project, trim and arrange video, captions, simple music (timeline audio + built-in inserts if feasible), social-sized export, all offline-capable after first load (PWA).

It is **not** a full Music Studio / Pro DAW port. Desktop remains the authority for:

| Desktop-only | Why |
|---|---|
| VST3 scan / host / editor windows | Native out-of-process host (`src/main/pluginHosting.ts`, `native/audio-service`) |
| ASIO / low-latency device control | Native drivers + JUCE; WASAPI stays on desktop too |
| Full Music Studio (piano roll depth, multicore RT graph, plugin slots) | `FLAGS.musicStudio` + native audio-service |
| Electron in-app BrowserView + extract pipeline | Separate product surface; web users use the host browser |
| OS keyring / DPAPI / protected profile registry | No equivalent with equal strength in the browser |
| Self-built GPL FFmpeg export pipeline as shipped today | Process spawn + corresponding-source release model |

## 2. Runtime shape

```
┌─────────────────────────────────────────────────────────────┐
│  PWA shell (service worker + app shell)                     │
│  ┌──────────────────────┐  ┌─────────────────────────────┐ │
│  │ React UI             │  │ Browser platform adapters   │ │
│  │ (from src/renderer)  │←→│ file / crypto / media /     │ │
│  │ + shared contracts   │  │ audio / storage / jobs      │ │
│  │ (from src/shared)    │  │ (replace src/main + preload)│ │
│  └──────────────────────┘  └─────────────────────────────┘ │
│           │ OPFS / IndexedDB / File System Access API        │
│           ▼                                                  │
│  Local project + media (plain or MMENC2 ciphertext)          │
└─────────────────────────────────────────────────────────────┘
```

- **No Electron main process.** `window.api` (preload) is replaced by a typed `WebPlatform` interface with the same *capability names* where possible so renderer store modules can swap transport.
- **Control plane vs processing** (owner north-star rule): UI/project/commands stay out of the audio/render hot path. AudioWorklet and WebCodecs workers never await IndexedDB, network, or React state.

## 3. Module-by-module reuse — `src/renderer`

Inventory basis: current tree under `src/renderer/src/` (see also [docs/MAP.md](../MAP.md)).

### 3.1 Reuse with thin platform adapters (target: first web cut)

| Module area | Path | Web plan |
|---|---|---|
| App shell / studios | `App.tsx`, `navigation/` | Keep single page-selector pattern; hide Music / Music Video / Pro pages not in Quick MVP |
| Shared UI kit | `ui/` | Reuse as-is (tokens, dialogs, tabs); CSS variables already theme-driven |
| Home / hub | `components/` home tiles | Subset of hub tiles: New Video (Quick), Open, Recent (OPFS), Help |
| Timeline (video) | `components/TimelineView*.tsx`, related | Primary editor; gate Pro-only gestures behind Quick |
| Inspector | `components/InspectorShell.tsx` | Reuse; strip desktop-only sections |
| Export setup | `components/ExportSetup.tsx` | Quick presets only (social sizes); Advanced codecs stay desktop or later |
| Library UI | Library components + `store/library.ts` | Local OPFS library index; no Electron Library path |
| Preview | `preview/` (WebGL2 compositor) | Keep WebGL2 first; WebGPU is a later ADR option (`docs/adr/2026-11-06-arch-gpu-rendering.md`) |
| Hover scrub | `hover/` | Keep if cheap; defer if File System Access latency hurts |
| Help / tours | `help/` | Ship Quick journey pages only; screenshots from web harness later |
| Store / undo | `store/project.ts`, history hooks | Swap IPC for `WebPlatform.project.*`; keep undo model |
| Text | `text/` worker | Keep worker; fonts via bundled WOFF in PWA |
| Styles / fonts | `styles.css`, `fonts/` | Same design system |

### 3.2 Reuse later (after Quick MVP)

| Module area | Notes |
|---|---|
| `components/music/*` | Only a **simple** audio lane in MVP; full Arrange / Mixer / PluginBrowser stay desktop |
| `ViewApp` / `PlayerApp` / `MonitorApp` | Multi-window Electron roles → single-tab or optional second tab; no native monitor window |
| BrowserView UI | Not ported; link-out to system browser if needed |
| Security / lock UI | Simplified web vault (WebCrypto + OPFS); no decoy/hidden profiles in Phase 0 |

### 3.3 Do not port

| Module area | Reason |
|---|---|
| Plugin browser / editor chrome | VST3 desktop-only |
| ASIO / device control panels | Desktop-only |
| Anything assuming `mm://` media protocol | Replace with blob URLs / OPFS file handles |

## 4. Module-by-module reuse — `src/shared`

`src/shared` is the primary reuse surface: pure TypeScript, no Node imports in contracts.

### 4.1 Ship in web bundle (Phase 0)

| Domain | Key modules | Role on web |
|---|---|---|
| Montage model | `montage/model.ts`, `resolve.ts`, `layers.ts`, `layouts.ts`, `transitions.ts`, `effects.ts`, `filters.ts`, `keyframes.ts`, `migrate.ts` | Authoritative project graph for Quick video |
| Top-level project | `types.ts`, `projectKind.ts`, `projectHealth.ts` | Same document shape where fields apply |
| Commands | `commands.ts`, `menuModel.ts`, `commandSearch.ts`, `intents.ts` | Filter by `needs` / Quick context; Ctrl K still opens command search |
| Workspace | `workspace.ts`, `workspaceMode.ts`, `studioRegistry.ts`, `startup.ts` | `FLAGS.musicStudio` **false** on web MVP (or a `FLAGS.mirageWeb` surface that hides Music) |
| Export goals | `exportGoals.ts`, `exportFormats.ts`, `outputLimits.ts` | Subset of formats the browser can actually encode |
| Estimate | `estimate.ts` (pure parts) | Browser timings replace main-side probes |
| Jobs types | `jobs.ts` | In-tab job list backed by OPFS |
| VOR / oplayer | `vor/*`, `oplayer/*` | Describe WebCodecs / Canvas backends honestly |
| Studio framework | `studioFramework/*` | Keep contracts; Video studio only at first |
| i18n / help ids | `helpTopics.ts`, `tours.ts`, `i18nCatalogue.ts` | Subset |
| Security policy shapes | `securityPolicy.ts`, `privacy.ts` | Policy objects; crypto in adapter |

### 4.2 Shared music — selective

| Module | Web MVP | Later |
|---|---|---|
| `music/model.ts` (minimal audio events on video timeline) | Yes, read/write subset | Full DAW section |
| `music/automation.ts`, `comping.ts`, `smf.ts`, sampler, MPE | No | Desktop or Phase 2+ |
| `audioProtocol.ts`, `plugins/*`, `sandbox/policy.ts` | No (native host) | Never in browser for VST |

### 4.3 Keep desktop-only (do not imply web support)

`audioProtocol.ts` ASIO hooks, plugin slot protocol, entitlements commercial gates, BrowserView permission contracts used only by Electron.

## 5. Main-process replacements (`src/main` → browser adapters)

Every capability below is a **typed adapter**. Names are planning labels, not shipped packages.

### 5.1 File access

| Desktop | Web replacement |
|---|---|
| `projects.ts`, `projectFile.ts`, native dialogs | **File System Access API** (`showOpenFilePicker` / `showSaveFilePicker`) + **OPFS** for autosave workspace |
| `mm://` media protocol | `blob:` / `FileSystemFileHandle` + permission persistence |
| `shellOpen` / Reveal in Explorer | Not available; show path/name only |
| Atomic rename (`.part`) | OPFS write → rename pattern mirrored in adapter |

**Codex decision:** prefer OPFS for the working copy (reliable permission) and optional user-chosen folder via File System Access for "Save as" / "Collect media". Safari gaps are documented as unsupported until verified.

### 5.2 FFmpeg / export / decode

| Desktop | Web replacement |
|---|---|
| `ffmpeg.ts`, `render.ts`, graph builders | **WebCodecs** `VideoEncoder` / `VideoDecoder` / `AudioEncoder` / `AudioDecoder` for supported codecs |
| Proxies / extract / convert | In-worker pipelines; no child process |
| Optional heavy encode | **Licence-checked ffmpeg.wasm** only if owner approves GPL corresponding-source for the web distribution; otherwise refuse and offer "Open in desktop Mirage" |

Export MVP targets: browser-native MP4/WebM paths that WebCodecs + muxer libraries (permissive) can produce. Honest UI when a preset needs desktop FFmpeg.

### 5.3 Audio

| Desktop | Web replacement |
|---|---|
| Native audio-service (JUCE) | **AudioWorklet** graph for preview / simple mix |
| WASAPI/ASIO devices | Browser output device enumeration only (`AudioContext`); no ASIO |
| Recording | `getUserMedia` → Opus/PCM into OPFS; crash journal simplified |
| Built-in inserts | Port pure DSP to AudioWorklet or WASM **only** if licence-clean and CPU budget allows |

Video-only projects never start a heavy audio engine (same product rule): lazy AudioContext on first audio use.

### 5.4 Encryption (same MMENC2)

| Desktop | Web |
|---|---|
| `chunked.ts` MMENC2 (Node `crypto`) | **WebCrypto** AES-GCM + HKDF implementing the **same on-disk format** |
| Header 48 bytes, magic `MMENC2`, chunk log2 default 16 (64 KiB), domain id, file id, nonce prefix | Byte-identical so desktop and web can open each other's sealed media |
| File key = HKDF-SHA256(domain key, salt=file id, info=`mm-file-v2`) | Same info string and lengths |
| Small files / projects (MMENC1 / project envelopes) | WebCrypto AES-GCM with existing envelope layouts where documented |
| Key wrapping (Argon2id / scrypt wraps) | `hash-wasm` or WebAssembly Argon2id already used on desktop patterns; wraps stay local in OPFS vault |
| Recovery keys | Same UX: shown once, user stores offline; server never sees them |

**Invariant:** plaintext protected media never lands in Cache Storage shared across origins; decrypted bytes live in memory or origin-private OPFS with lock clearing keys from JS memory best-effort (same residual as desktop: runtime may retain copies).

### 5.5 Storage

| Need | API |
|---|---|
| Project working set, sealed media | **OPFS** |
| Settings, vault wraps, job list metadata | **IndexedDB** (structured) |
| Large binary caches | OPFS; quota UX when `navigator.storage.estimate()` is low |
| Persist permission | `navigator.storage.persist()` request after first save |

### 5.6 Jobs / workers

Replace `main/jobs.ts` with an in-page queue + `Worker` / `VideoEncoder` back-pressure. Lock/visibility: when the tab is discarded, jobs pause; on return, journal resumes (mirror recording journal idea at a smaller scale).

### 5.7 Profiles / lock

Phase 0: **single web profile per origin** with optional PIN/password wrapping a vault key in IndexedDB. No hidden profiles, no decoy sessions, no DPAPI. Cross-device identity waits for sync phases.

### 5.8 IPC / windows

No `ipcMain`. Commands call adapters directly. Multi-window → optional second browser tab with `BroadcastChannel` for ephemeral selection sync (not a security boundary).

## 6. Packaging (PWA)

| Item | Plan |
|---|---|
| App shell | Vite (or existing renderer bundler) targeting `browserslist` modern evergreen |
| Service worker | Precache shell + shared WASM; **never** cache decrypted user media in the SW cache |
| Manifest | Name "Montage Mirage", A4 tile icons from brand sources (`designs/concept/LogoOptical` / lockup) — brand rules unchanged |
| Install | Installable PWA on desktop Chromium first; iOS/Android as follow-up with File System Access gaps noted |
| Updates | Content-hashed assets; prompt reload; do not break OPFS schema without migration |
| Origin | Owner chooses domain later (open decision); until then local/`localhost` prototype only |

## 7. Quick-mode MVP scope (acceptance sketch)

**In**

1. Create / open a video project (OPFS + optional disk file).
2. Import media via file picker into local library (copy into OPFS; optional MMENC2 when protection on).
3. Timeline edit: trim, split, rearrange, basic transitions already in shared model.
4. Captions / simple text titles (existing text path).
5. Preview at interactive rate on mid-range laptop (see §8).
6. Export one social preset (e.g. 1080p H.264 or WebM) via WebCodecs path **or** clear "needs desktop" if unavailable.
7. Offline edit after first install (airplane mode).
8. Help topic for Quick web journey (truthful: what works in browser vs desktop).

**Out (explicit)**

- VST/AU, ASIO, full Mixer, piano roll, MIDI learn, plugin scan.
- Mirage Cloud accounts, sharing links, cloud render.
- Encrypted multi-device sync (Phase 1 — see mirage-cloud.md).
- Private Browsing product window (host browser private mode is enough to document).
- Hidden profiles / decoy.

## 8. Browser performance budget (Phase 0 targets)

Targets are **planning budgets**, not measured gates yet. First prototype task must record real numbers on a reference laptop (owner PC class) before raising them.

| Metric | Budget | Notes |
|---|---|---|
| First interactive (cold, cached shell) | ≤ 3 s on broadband; ≤ 5 s on mid laptop SSD | Shell only; no project open |
| Open 1080p 5-min project (proxied) | ≤ 2 s to editable timeline | Proxies preferred over full decode |
| Preview 1080p30, light grade | ≥ 0.9× realtime average; never unbounded main-thread block > 50 ms | WebGL2 path |
| Audio preview (simple timeline) | Callback under 10 ms in AudioWorklet; no IPC | |
| Export 1080p30 60 s social | ≤ 4× realtime on mid integrated GPU when WebCodecs HW available; soft-fail to software with estimate | |
| OPFS working set | Warn at 80% of `storage.estimate()` | |
| Memory | Tab JS heap warn > 1.5 GB; abort decode storm | |

**Test rule:** budgets are measured in-browser with the web harness (future); never claim a pass without numbers.

## 9. Phasing inside Mirage Web

| Step | Deliverable | Depends |
|---|---|---|
| W0 | This spec + overview | done when specs land |
| W1 | Offline web prototype: shell + OPFS project open/save + timeline read-only | 3700b0 (queue) |
| W2 | Edit + WebCodecs preview decode | W1 |
| W3 | Captions + one export preset | W2 |
| W4 | Optional MMENC2 seal for local library | W2; crypto parity tests vs desktop fixtures |
| W5 | PWA install + offline shell | W3 |
| W6 | Simple timeline audio via AudioWorklet | W3; still no VST |

Phase 1+ (own-cloud sync, dashboard, AWS) are specified in [mirage-cloud.md](mirage-cloud.md) and must not block W1–W5.

## 10. Threat model (web-local)

| Threat | Mitigation |
|---|---|
| XSS in origin | Strict CSP; no `eval`; treat project text as data; same AI fencing rules if assistant appears later |
| Malicious media | Decode in workers; size caps; no native plugin load |
| Stolen disk / OPFS | Optional MMENC2 + password wrap; without password, same as unencrypted desktop Library |
| Service worker cache leak | Never put plaintext media in Cache Storage |
| Supply chain | Lockfile + audit; no random CDN scripts |
| Curious cloud sync later | E2E design in mirage-cloud.md; Phase 0 has no upload |

**Does not protect:** malware in the same browser profile, weak passwords, screenshots, DRM-circumvention (refuse), or features requiring desktop OS encryption.

## 11. Relation to SF-31

[SF-31](../roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt) is **optional encrypted backup to the user's own cloud folder**, off by default, keys never leave the PC, **no Montage Mirage server**. Mirage Web Phase 0 does not implement SF-31. Phase 1 upgrades that idea to multi-PC **sync** using the same E2E rules (mirage-cloud.md). Mirage Cloud (Phase 3) is a separate hosted option, still E2E.

## 12. Open decisions (owner)

Recorded also in the task report:

1. Public web origin / domain and TLS certificate purchase timing.
2. Whether any GPL ffmpeg.wasm may ship in the PWA (default recommendation: **no**; desktop hand-off instead).
3. Quick MVP codec list (H.264 via WebCodecs vs WebM/VP9/AV1 only).
4. Whether web protection UX includes recovery keys in v1 or password-only with strong warnings.
5. Browser matrix minimum (Chromium desktop first only?).

## 13. Non-goals

- Rewriting the desktop app around the PWA.
- Production AWS or real provider OAuth in Phase 0.
- Claiming preview/export parity with desktop FFmpeg graphs.
- Porting native audio-service into WASM as a hidden DAW.
