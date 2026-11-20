# Module / engine / authority boundary contracts (ARCH-D01)

**Status:** TARGET (contracts only). **Date:** 2026-11-19.  
**Authoritative ADR:** [planning/adr/ADR-005-module-engine-authority-boundaries.md](../../planning/adr/ADR-005-module-engine-authority-boundaries.md).  
**Also read:** [docs/architecture/modules.md](../architecture/modules.md), [docs/MAP.md](../MAP.md), module READMEs under `src/shared`, `src/main`, `src/preload`, `src/renderer`, `native/audio-service`.

This spec is the builder checklist for dependency direction and authority. It does **not** approve any production engine or data migration.

## Dependency direction

```
src/shared (pure core)
    ↑
src/main (platform / security / data / media / audio client / AI adapters)
    ↑
src/preload (typed least-authority bridge only)
    ↑
src/renderer (studios / UI / preview)
```

- Core: no Electron, Node I/O, React, or main/preload implementations.
- Main: never imports renderer or preload implementations; rechecks authorization on every sensitive path.
- Preload: exposes typed API; never imports service implementations.
- Renderer: uses guarded bridge + shared contracts only; never bypasses project-state, security, or media-access authority.
- Native audio service: versioned protocol via main; no profile keys; RT callback never locks, allocates, does I/O, or waits on IPC.

Enforcement today: `npm run lint:boundaries` (WARN ratchet). Promotions to error need a clean measured baseline per area (programme F01).

## Authority owners (do not duplicate)

| Concern | Authoritative module | Entry symbols |
|---|---|---|
| Keys / unlock | `src/main/keyring.ts` | `Keyring`, `keyring` |
| Project persistence / protect | `src/main/projects.ts` | `readProject`, `writeProtectedProject`, `protectProject`, … |
| Document lifetime | `src/main/projectLifetime.ts` | `ProjectLifetime` |
| Protected media paths | `src/main/protectedPaths.ts` | `registerProtectedAccess`, `localFile`, `localArgs` |
| Audio process | `src/main/audioService.ts` | `AudioService`, `getAudioService` |
| RT engine | `native/audio-service` | `Main.cpp`, `RtEngine.h` / `mmrt::Engine` |
| Commands | `src/shared/commands.ts` | `COMMANDS`, `commandById` |
| Models / AI download | `src/shared/models.ts`, `src/main/models/manager.ts` | `MODELS`, `ModelManager` |
| Cloud adapters | `src/shared/assistant/cloud.ts`, `src/main/ai/cloud.ts` | `CLOUD_ADAPTERS`, sealed `cloud.bin` |
| Library / analysis | `src/main/library/*`, `src/shared/mediaIndex.ts`, `src/shared/music/analysis.ts` | analyse/indexer/embedder; `analysisCacheKey` |
| IPC guard | `src/main/ipcGuard.ts` | `guardedHandle`, `guardedOn` |

One project, multiple workspaces: switching studio/workspace must not stop recording, plugin state, or exports. Video-only never starts the audio service.

## Control plane vs processing

- **Control plane:** project model, commands, UI, AI orchestration, jobs scheduling, keyring, media grants.
- **Processing:** RT audio graph, FFmpeg/export workers, decode/scrub caches, AI inference workers.
- Processing receives only **granted** inputs. Failures stay contained; unsupported protected paths fail closed.

## Forbidden

- Second model manager, assistant stack, Player, jobs queue, or analysis cache.
- Ambient authority in the renderer (keys, raw paths, RT control).
- Cross-profile content-hash equality oracle or shared protected caches.
- Production replacement of project store / media engine / GPU path without the matching owner gate.
- Unrestricted AI tool calls; cloud use on protected inputs until an approved safe path replaces L7 refusal.

## Follow-ons

ARCH-D02 (transactions/snapshots/variations), ARCH-D03 (blob/key/index threat model), ARCH-D04 (versioned IPC/headless), ARCH-D05 (golden/restore protocol), then F01 boundary ratchet and F02 flags — see ARCHITECTURE-PROGRAMME and ADR-005 §5.
