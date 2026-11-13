# Shared model (`src/shared`)

## Where to start

1. Module contract: [`src/shared/README.md`](../../src/shared/README.md)
2. Generated map: [`docs/MAP.md`](../MAP.md)
3. Boundary adoption: [modules.md](modules.md)
4. UI layering that consumes this: [docs/ARCHITECTURE-UI.md](../ARCHITECTURE-UI.md)

`src/shared` is the **pure core**: types, serializable contracts, validators, registries. No Electron, Node I/O, React, or main/preload implementations.

## Key files

| Path | Role |
|---|---|
| `src/shared/types.ts`, `project.ts` | Project / app shared types |
| `src/shared/music/model.ts` | Music section model + `MUSIC_VERSION` / `migrateMusic` |
| `src/shared/music/midi.ts`, `automation.ts`, … | MIDI, automation, timebase helpers |
| `src/shared/montage/` | Video montage structures |
| `src/shared/commands.ts` | Global command registry (Ctrl K / menus / undo names) |
| `src/shared/audioProtocol.ts` | ARCH-1 protocol (TS source of truth) |
| `src/shared/audioGraph.ts`, `audioInserts.ts`, `audioDevices.ts` | Graph, inserts, device backends |
| `src/shared/vor/plan.ts`, `vor/registry.ts` | Visual op registry / backend levels (`preview-canvas`, `ffmpeg`, …) |
| `src/shared/designTokens.ts` | Design tokens (fed to renderer via `npm run ui:tokens`) |
| `src/shared/help.ts`, `helpTopics.ts` | Help topic ids |
| `src/shared/chrome.ts`, `workspaceMode.ts`, `brand.ts` | Window chrome / modes / brand |
| `src/shared/entitlements.ts` | Profile capability rules (not commercial licensing) |

There is **no** module named `codecBackends`. Audio device backends live in `audioDevices.ts`; visual/render backend selection lives under `vor/`. Export encoder wiring lives in main (`encoders.ts`, `encoderArgs.ts`) with shared format tables where present.

## Commands and undo

- One command = one registry entry in `commands.ts` (id, label, default shortcut).
- Renderer runs commands via `src/renderer/src/store/commands.ts` / `ops.ts`; history lives with project store (`store/project.ts`).
- View switching must not mutate content; Quick/Standard/Pro must not hide data or change content.
- Undo names and shortcuts stay stable across access points (menu, toolbar, Ctrl K).

## Protocol and backends

- Audio: negotiate version on `hello`; validate every request (see [audio-engine.md](audio-engine.md)).
- Device backends: `BACKEND_IDS` in `audioDevices.ts` (includes `asio` — publish gate separate).
- VOR backends: capability levels per op in `vor/plan.ts` — prefer documented fallbacks, never silent quality lies.

## Migrations (data version vs G4)

| Layer | Where | Notes |
|---|---|---|
| App data folder | `src/main/dataMigration.ts` (`DATA_VERSION = 1`, `DATA_MIGRATIONS`) | Backup before incompatible steps; newer data left untouched |
| Music project section | `music/model.ts` (`MUSIC_VERSION`, `migrateMusic`) | Unknown/newer kept; backup before migrating on save |
| MIDI / drum patterns | `MIDI_FORMAT_VERSION`, `DRUM_PATTERN_FORMAT_VERSION` | Refuse unsupported with data kept |
| Built-in FX format | Gate G4 in `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` | Append-only insert type ids |
| Studio framework / saved layouts | Gate G4 also used for studio/saved-format changes (`planning/MANAGER-DECISIONS/G1-studio-framework.md`) | Manager approval before format change |

Preserve unknown/newer fields. Never overwrite the only copy without a backup. See also [`docs/UPDATES-DATA-AND-SECURITY.md`](../UPDATES-DATA-AND-SECURITY.md).

## Boundary rules (`lint:boundaries`)

- Run: `npm run lint:boundaries` → [`scripts/check-boundaries.mjs`](../../scripts/check-boundaries.mjs).
- Direction: core ← adapters/services ← UI. Core imports only core + pure libraries.
- WARN mode is debt evidence, not permission to add violations ([modules.md](modules.md)).
- After inventory/contract changes: `npm run docs:map` / `docs:map:check` (lane C docs-only tasks skip unless MAP links change — this task did not need it).

## How to change X safely

| Change | Safe path |
|---|---|
| New shared type / validator | Add pure module; unit test; no Node APIs |
| New command | Register in `commands.ts`; wire one runner; expose via menus/Ctrl K |
| New audio request | Extend `audioProtocol.ts` + native validators; bump version if needed |
| New insert type | Append-only ids in `audioInserts.ts` + `Dsp.h` (G4) |
| Format migration | Add migration step + raise version; backup; never delete recovery fallbacks |
| Secrets | Never put keys/credentials in shared |

## How it's tested

- Targeted: `node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts` (and peers named in `src/shared/README.md`)
- Protocol: `test/audioProtocolV2.test.ts`, insert table vs native header
- Boundaries: `npm run lint:boundaries`
- Full suite at release / stage end — not for every docs edit

## Rules you must not break

- Pure core only; studios never bypass project-state / security / media-access contracts.
- Keep unknown data; no destructive “normalize away” of newer fields.
- No secrets in shared.
- Production data/engine replacement needs the recorded owner gate — feature flags alone are not enough.
