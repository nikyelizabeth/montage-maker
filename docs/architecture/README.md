# Montage Mirage — architecture overview

Short map of how the desktop app is put together. Read this first; then open the area guide for the subsystem you need. Code paths are relative to the repo root. Generated inventory: [docs/MAP.md](../MAP.md). Boundary rules: [modules.md](modules.md).

## Processes

| Process | Role | Where it lives |
|---|---|---|
| **Renderer (UI)** | Studios, preview, help, command search | `src/renderer` (shells: `App.tsx`, `MonitorApp.tsx`, `PlayerApp.tsx`, `ViewApp.tsx`) |
| **Main** | Profiles, projects, jobs, FFmpeg, security, brokers | `src/main` (`index.ts`) |
| **Preload bridge** | Typed least-authority `window.api` | `src/preload/index.ts` |
| **mm-audio-service.exe** | Real-time device I/O, mixer, recording, built-in DSP | `native/audio-service` → packaged as `audio-service/` |
| **mm-plugin-host.exe** | Planned sandboxed VST hosting | **Not built yet** — design only: [plugin-host.md](plugin-host.md), [docs/spec/2026-11-05-plugin-host-design.md](../spec/2026-11-05-plugin-host-design.md) |
| **FFmpeg / ffprobe** | Decode, encode, remux (spawned by main) | Vendor / self-built binaries; policy in [docs/CODEC-LICENSING.md](../CODEC-LICENSING.md) |

Stable and Dev channels keep separate data folders (`src/main/channel.ts`: `Montage Maker Stable` vs `Montage Maker Dev`). Agents never touch the Stable install or its AppData.

## How they talk

```mermaid
flowchart LR
  UI[Renderer UI] -->|IPC invoke/send<br/>namespace:action| Preload[Preload bridge]
  Preload --> Guard[ipcGuard + main]
  Guard -->|named pipe / socket<br/>ARCH-1 frames| Audio[mm-audio-service]
  Guard -->|spawn| FFmpeg[FFmpeg/ffprobe]
  Audio -.->|planned SHM mailboxes| Host[mm-plugin-host]
  Audio -.->|planned short-lived| Scan[plugin scanner]
```

- **UI ↔ main:** channels like `project:*`, `audio:*`, `replica:*`. Every handler goes through `guardedHandle` / `guardedOn` in [`src/main/ipcGuard.ts`](../../src/main/ipcGuard.ts). Window roles and delivery: [`src/main/windows.ts`](../../src/main/windows.ts) (`editor | workspace | monitor | player | worker`).
- **Main ↔ audio service:** length-prefixed frames (LE length + type byte + JSON or binary PCM). Protocol constants live in [`src/shared/audioProtocol.ts`](../../src/shared/audioProtocol.ts) (`PROTOCOL_VERSION = 8`, `MIN_PROTOCOL_VERSION = 1`). Client: [`src/main/audioService.ts`](../../src/main/audioService.ts).
- **Plugins (future):** service supervises host; audio callback never waits on the host. See [plugin-host.md](plugin-host.md).

## Where data lives

| Kind | Location / notes |
|---|---|
| Profiles, keys, settings | Per-channel AppData (`DATA_FOLDER` in `channel.ts`); encrypted for protected profiles |
| Projects | User project files + main persistence (`projects.ts`, `projectFile.ts`) |
| App data format | `data-version.json`, `DATA_VERSION = 1` in [`src/main/dataMigration.ts`](../../src/main/dataMigration.ts) |
| Music section | Versioned in [`src/shared/music/model.ts`](../../src/shared/music/model.ts) (`MUSIC_VERSION`, migrations) |
| Protected media | Never plaintext on disk or shared cache; see [docs/SECURITY.md](../SECURITY.md) |
| Work / output folders | `WORK_FOLDER` / `OUTPUT_FOLDER` in `channel.ts` (Dev vs Stable) |

Video-only projects must not start the audio service.

## Area guides

| Guide | Topic |
|---|---|
| [audio-engine.md](audio-engine.md) | Native RT engine, DSP, tests / soaks |
| [plugin-host.md](plugin-host.md) | Sandbox design (not implemented yet) |
| [shared-model.md](shared-model.md) | `src/shared` contracts, commands, migrations |
| [main-process.md](main-process.md) | Services map, safe IPC |
| [ui.md](ui.md) | Renderer layers, design system, Ctrl K |
| [harness-and-tests.md](harness-and-tests.md) | Unit tests, harness, qa:ui, opt-in suites |
| [release-and-builds.md](release-and-builds.md) | Dev builds, release-auto, FFmpeg/ASIO gates |
| [decisions.md](decisions.md) | Index of design decisions |

## Existing stubs (keep; do not duplicate)

- [modules.md](modules.md) — area boundaries and `lint:boundaries`
- [build-vs-assemble.md](build-vs-assemble.md) — assemble proven engines; owner gates for replacements
- [capabilities.md](capabilities.md) — operation capability contract (PL-1)
- [entitlements-contract.md](entitlements-contract.md) — optional entitlement interface
- [resource-reporting.md](resource-reporting.md) — process resource budgets (PL-2)
- [docs/ARCHITECTURE-UI.md](../ARCHITECTURE-UI.md) — renderer layering (summarised in [ui.md](ui.md))

## Rules you must not break (whole app)

1. Dependency direction: pure `src/shared` ← main/native adapters ← renderer. No UI importing main/native implementations.
2. Only `ipcGuard` may touch `ipcMain` or create `BrowserWindow`s.
3. Audio callback: no locks, allocs, I/O, or waits on IPC/disk/renderer.
4. Protected media and keys stay out of plaintext disk, shared cache, plugin host, and logs.
5. No new process/engine/security policy without the applicable owner gate ([build-vs-assemble.md](build-vs-assemble.md), [decisions.md](decisions.md)).
