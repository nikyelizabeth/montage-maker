# Live frame sharing: Spout2 (Windows), Syphon (macOS later), NDI (licence-gated)

Task PROTO-live-frame-sharing-spout (3514p), 2026-11-11, claude-opus. Status: design + measured prototype. Nothing shipped.
Prototype: `planning/app/checks/spout-proto/` (clean-room C++/D3D11, not shipped). Results: `planning/reports/spout-proto-results.json`.
Related: [RENDER-ARCHITECTURE.md](RENDER-ARCHITECTURE.md) §1 (Spout is a `Sink` with `surface: 'd3d11'`),
[EXTERNAL-VIDEO-OUTPUT.md](EXTERNAL-VIDEO-OUTPUT.md) (picture output window = sibling sink), licence row C9 in `docs/legal/LICENCE-ACTIONS.md`.

## 1. Goal
Let OBS, Resolume, TouchDesigner, vMix etc. take Mirage's live picture (preview or program) on the same PC **without encoding
and without a CPU copy**. Windows: Spout2 (GPU texture sharing). macOS later: Syphon (same idea on IOSurface/Metal).
Across machines: NDI (licence-gated, CPU encode, see §6).

## 2. How Spout2 works (what the prototype implements)
Spout is a convention over Windows named objects plus one D3D11 shared texture; no server, no driver.

| Object | Name | Content |
|---|---|---|
| Sender registry | shared memory `SpoutSenderNames` (+ mutex `SpoutSenderNames_mutex`) | MaxSenders x 256-byte names (MaxSenders from `HKCU\Software\Leading Edge\Spout\MaxSenders`, default 64) |
| Sender info | shared memory `<sender name>` (+ mutex `<name>_mutex`) | `SharedTextureInfo` (280 bytes): 32-bit legacy shared handle, width, height, DXGI format, usage, 256-byte description (host path), partner id |
| Texture access | mutex `<name>_SpoutAccessMutex` | held while writing / reading the texture |
| Active sender | shared memory `ActiveSenderName` | 256 bytes |
| Texture | D3D11 texture, `D3D11_RESOURCE_MISC_SHARED` (legacy handle), BGRA8 | the frame |

The layout above was written from the protocol's public description, not copied from Spout code. **Before shipping, vendor SpoutDX
(BSD-2, verify the tag's licence file) instead of the clean-room code** — it also brings the frame-count semaphore, CPU fallback for
mismatched GPUs and receiver-side conventions that real apps rely on. The prototype exists to measure cost and the Electron bridge.

## 3. Measured results (prototype, 2026-11-11)
Host: Intel i9-10900K (20 threads), 32 GB, NVIDIA GeForce RTX 4080, Windows 11. Sender and receiver are separate processes,
each with its own D3D11 device; 60 fps for 6 s (360 frames) per case; frame content = full-frame incompressible noise + a 16-byte
stamp (QPC submit time, frame index, magic). Command: `node --import ./test/ts-hooks.mjs --test planning/app/checks/spout-proto/spout-bench.test.mjs`
(tests 1, pass 1, fail 0).

| Case | Sent / late / busy | Spout GPU copy (median / p95) | Sender CPU per frame (median) | Bridge ready-wait (median) | Received / gaps / bad stamps | Latency submit -> receiver CPU (median / p95 / max) | Receiver full-frame copy |
|---|---|---|---|---|---|---|---|
| 1080p60 direct | 360 / 0 / 0 | 0.0105 / 0.0106 ms | 0.029 ms | — | 301 / 0 / 0 | 1.30 / 2.41 / 13.9 ms | 0.21 ms |
| 1080p60 bridge (NT handle -> Spout) | 360 / 0 / 0 | 0.0105 / 0.0109 ms | 0.082 ms | 0.097 ms | 301 / 0 / 0 | 1.59 / 2.65 / 5.4 ms | 0.22 ms |
| 2160p60 direct | 360 / 0 / 0 | 0.053 / 0.057 ms | 0.029 ms | — | 301 / 0 / 0 | 1.38 / 2.60 / 16.1 ms | 0.28 ms |
| 2160p60 bridge | 360 / 0 / 0 | 0.047 / 0.096 ms | 0.089 ms | 0.177 ms | 301 / 0 / 0 | 1.41 / 2.82 / 14.0 ms | 0.25 ms |

CPU path for comparison (what NDI or any CPU-memory protocol must pay before encoding): GPU frame -> staging -> system memory,
240 iterations: **1080p 1.48 ms median (p95 2.48), 7.9 MB/frame; 2160p 7.60 ms median (p95 9.40), 31.6 MB/frame** — at 4K60 that is
46 % of a 16.7 ms frame on one thread, versus ~0.05 ms GPU + 0.09 ms CPU for Spout.

Reading the numbers honestly:
- The Spout share costs one GPU texture copy: under 0.1 ms per frame at 4K60 (< 0.6 % of the frame). The 1080p copy (0.0105 ms) is
  probably served from the RTX 4080's 64 MB L2 because the source repeats; from VRAM bandwidth (~717 GB/s) a fresh 1080p frame
  should cost ~0.02-0.03 ms. Either way negligible.
- Latency includes the receiver's 1 ms poll (`Sleep(1)`), so the GPU hand-off itself is below the ~1.3-1.6 ms median. Max outliers
  (5-16 ms) are Windows scheduling of the polling receiver, not dropped frames (0 gaps in every case).
- The bridge case reproduces what Electron offscreen rendering with `webPreferences.offscreen.useSharedTexture` hands out
  (an NT-handle texture from another D3D11 device, Electron 45 `OffscreenSharedTexture.textureInfo.handle.ntHandle`): opening it with
  `ID3D11Device1::OpenSharedResource1` and copying into the Spout texture adds ~0.05 ms CPU and a ready-wait of 0.1-0.18 ms.
- Only one GPU vendor measured. Untested: AMD/Intel GPUs, hybrid laptops (iGPU + dGPU: a receiver on the other adapter cannot open
  the handle; SpoutDX's CPU fallback covers it), Chromium's own offscreen frame latency, real receivers.

### Untested (install nothing)
- **OBS**: OBS Studio is installed on this PC but **without the Spout2 plugin** (no `*spout*` in `obs-plugins/64bit`), so OBS receive is
  untested. Resolume, TouchDesigner, vMix and the Spout demo receivers are not installed. `list` showed no other Spout senders.
- Compatibility of the clean-room layout with real receivers is therefore unverified; this is why the product build vendors SpoutDX.

## 4. Product design (for the build task)
### 4.1 Where the frame comes from
| Path | Frame source | When |
|---|---|---|
| A. Chromium program frame (first) | the program/preview page rendered in an **offscreen** BrowserWindow with `useSharedTexture: true`; main receives `paint` with an NT handle, local to the main process | first product slice: works with today's renderer-based preview and the 3590j2 picture-output page |
| B. Native render graph (later) | the future live runtime (3514n / north star) renders the program picture on its own D3D11 device and copies straight into the Spout texture ("direct" row) | when a native live compositor exists |

### 4.2 Process placement (needs the architecture gate)
- **Recommended: a small native helper process `mm-frame-share.exe`** (spawned by main like the audio service, own D3D11 device, owns
  the Spout senders). Per frame main duplicates the NT handle into the helper (`DuplicateHandle`, we hold the child's process handle),
  sends `{frameId, handle, w, h}` over a pipe, the helper opens + copies + waits for its event query (~0.1-0.2 ms) and acks; main then
  calls `texture.release()`. Crash isolation (a GPU driver fault kills the helper, not the app), no native code in Electron main,
  matches the Montage Runtime rule (engine work outside Electron).
- Alternative: a Node native addon in main — fewer moving parts, but a driver crash takes the whole app down. Rejected.
- **Never** in the audio service: its real-time thread must not share a process with GPU work.
- A new helper process is "new process architecture" (CURRENT-RULES §2/§9): the build task carries it as a gate for the manager.

### 4.3 Sink contract (fits RENDER-ARCHITECTURE §1)
`FrameStream { width, height, fps, pixel: 'rgba8', alpha: true|false, colour: bt709/sRGB full, surface: 'd3d11' }`,
`SinkCaps { backend: 'spout2', maxSide: 8192 (outputLimits), formats: [BGRA8] }`. v1 is SDR BGRA8 only (what nearly every receiver
expects); HDR (R10G10B10A2 / FP16) is a later option. Size = program resolution, never rescaled for the receiver.

### 4.4 Security and privacy (safest defaults)
- A Spout texture is readable by **any local process** that knows the sender name (legacy handles are global). Sharing is an explicit
  per-session action: off by default, never auto-starts on launch, visible "Sharing picture" indicator while on.
- **Protected projects / protected media / Private Browsing: sharing is refused** (same rule as the shared cache: protected content never
  leaves Mirage's protected boundary). Lock, profile switch and app quit stop every sender immediately (like `closeViews()`).
- Sender names never contain project or file names: `Montage Mirage - Program`, `Montage Mirage - Preview`.
- Behind a feature flag until the build task's QA passes; video-only projects never start the audio service for it.

### 4.5 UX (Flexible tier, for the build task)
One command `share.picture.toggle` in the command registry (Ctrl K "Share picture with other apps (Spout)"), reachable from
Tools and from the picture-output controls; choose Program / Preview; status chip while sharing; help page with an OBS how-to
(the user installs OBS's Spout2 plugin themselves; Mirage installs nothing).

## 5. Audio (Spout carries none) — options
| Option | How | Sync | Cost / licence | Verdict |
|---|---|---|---|---|
| 1. Receiver captures Mirage's audio | OBS "Application Audio Capture" (Windows 10 2004+ process loopback) or desktop audio; other apps: WASAPI loopback | Spout video ~1.5 ms + receiver; audio = Mirage device buffer + receiver; user aligns with OBS per-source "Sync offset"; Mirage can also show the picture-output A/V offset (`offsetSamples`, EXTERNAL-VIDEO-OUTPUT §3.2) | free, nothing installed | **v1** — document it in help |
| 2. Mirage audio to a chosen output device | existing audio-service routing to a second device the receiver records | same as 1 | free | supported today for users with a second device |
| 3. Virtual audio device | a driver-based loopback device (e.g. third-party cables) | as 1 | needs a signed driver or third-party install/purchase | not built; owner decision if ever wanted |
| 4. NDI | video + audio + timecode in one stream | timestamps per frame (best sync) | proprietary SDK terms; CPU readback (§3: 1.5 ms 1080p, 7.6 ms 4K per frame) + encode | licence-gated (LIVE22-NDI, 1.8.22) |

Spout2 has no per-frame timestamp; sync relies on its very low latency. A timestamped path (NDI, or a future own protocol) is the
answer for frame-accurate A/V across apps.

## 6. NDI and the other related outputs
- **NDI** (planned LIVE22-NDI, 1.8.22, licence-gated): network, cross-machine, carries audio + timecode, but needs the frame in CPU memory
  and a SpeedHQ encode — the measured readback alone is 1.5 ms (1080p) / 7.6 ms (4K) per frame. Both NDI and Spout are `Sink`s on the
  same program-frame interface; Spout is the zero-copy local path, NDI the network path. NDI never ships without the SDK terms review.
- **Virtual camera** (ST-7, 1.7.0): makes a scene a webcam for apps that only take cameras (Zoom, browsers). On Windows 11 it can use
  `MFCreateVirtualCamera` (no driver); it needs CPU or DXGI-surface frames and is a third sink on the same interface.
- **Picture output window** (3590j2): full-screen output on a display; shares the "program frame" producer with Spout.
- **Syphon** (macOS, later): same design with an IOSurface-backed Metal texture; Syphon is BSD-style, verify before vendoring.

## 7. Recommended release slot
**1.7.0 Live Studio core**, next to virtual camera, as "Share picture (Spout)" for program and preview, behind a flag until QA.
Prerequisites: 3590j2 picture-output window (the program-frame page), the manager's gate for the `mm-frame-share` helper process,
SpoutDX licence verification. Build task: `planning/queue-gated/3514pb-FEATURE-share-picture-spout.md`.
