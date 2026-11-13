# Main process (`src/main`)

## Where to start

1. Module contract: [`src/main/README.md`](../../src/main/README.md)
2. Entry: [`src/main/index.ts`](../../src/main/index.ts)
3. IPC / windows: [`src/main/ipcGuard.ts`](../../src/main/ipcGuard.ts), [`src/main/windows.ts`](../../src/main/windows.ts)
4. Security: [`docs/SECURITY.md`](../SECURITY.md)
5. Channel / data folders: [`src/main/channel.ts`](../../src/main/channel.ts)

Main owns authorized platform services: persistence, jobs, media/audio brokers, encryption, and spawned tools (FFmpeg, audio service). It never imports renderer or preload implementations.

## Services map

| Concern | Modules (under `src/main/`) |
|---|---|
| **Export / render** | `render.ts`, `renderPlan.ts`, `privateRender.ts`, `ffmpeg.ts`, `encoders.ts`, `encoderArgs.ts` |
| **Jobs / scheduling** | `jobs.ts`, `scheduler.ts` |
| **Library / media access** | `library/*` (access, protect, indexer, …) |
| **Security / encryption** | `security.ts`, `crypto.ts`, `keyring.ts`, `decoy.ts`, `vaultFile.ts`, `shareCrypto.ts`, … |
| **Browser** | `browser.ts` |
| **Audio IPC / engine client** | `audioService.ts`, `audioIpc.ts`, `audioDevices.ts`, `audioRecording*.ts`, `midi*.ts`, `mix*.ts`, … |
| **Projects** | `projects.ts`, `projectFile.ts`, `projectBackup.ts`, `migration.ts` |
| **App data migrations** | `dataMigration.ts` (`DATA_VERSION`) |
| **Windows / chrome** | `windows.ts`, `ipcGuard.ts`, appearance helpers |
| **Updates / notices** | update + whats-new wiring (see `docs/UPDATES-DATA-AND-SECURITY.md`) |

Preload exposes the typed bridge: [`src/preload/index.ts`](../../src/preload/index.ts).

## How to add an IPC channel safely

1. **Define the contract** in `src/shared` (types + validators; units/ranges documented).
2. **Expose** a narrow method on the preload `window.api` surface (`src/preload/index.ts`).
3. **Register** with `guardedHandle` / `guardedOn` only — never raw `ipcMain.on` / `handle`. (`test/ipcGuard.test.ts` fails if other main code calls `ipcMain.` or `new BrowserWindow(`.)
4. **Role rules:** update `DELIVERY`, `VIEW_READ_INVOKE`, `VIEW_INVOKE`, `PLAYER_INVOKE`, etc. in `windows.ts` if the channel is pushed to windows or invokable from non-editor roles. Default delivery is editor-only.
5. **Decoy / lock:** if the channel must work (or must not) under decoy/locked profiles, update `decoy.ts` allowlisting and re-check authorization in the handler (main revalidates; UI disable is not enough).
6. **Create windows** only via `createAppWindow` (integrated chrome, no default menu accelerators, refuse non-app navigation).
7. Prove with unit tests (`test/windows.test.ts`, `test/ipcGuard.test.ts`) and a targeted service test.

Channel naming convention: `namespace:action` (examples: `audio:transport`, `project:*`, `replica:views`).

## Window roles (quick)

| Role | Typical use |
|---|---|
| `editor` | Primary studio window; mutations |
| `workspace` / `monitor` | View / replica surfaces (fail closed on hang) |
| `player` | Playback window (limited invoke set) |
| `worker` | Background text/overlay workers |

Views that die or hang are destroyed; a hung view must not block locking.

## Rules you must not break

- Main **re-authorizes** every sensitive op (profile, hidden/decoy, media protect).
- Protected media: never plaintext disk or shared cache; release decrypted temps.
- Video-only projects must not start the audio service.
- No raw arbitrary renderer paths into FFmpeg/native without brokers.
- Stable channel data paths are untouchable from development worktrees.
- Taskbar-safe window placement (workArea, not bounds; see CURRENT-RULES).

## How it's tested

- `npm run typecheck` + targeted `test/*.test.ts` for the service you touched
- IPC invariants: `test/ipcGuard.test.ts`, `test/windows.test.ts`
- Native audio client: `npm run test:native` when `audioService.ts` / protocol change
- Full `npm test` + build at stage/release gates (not for docs-only)

## Related

- [shared-model.md](shared-model.md) — contracts the handlers validate
- [audio-engine.md](audio-engine.md) — pipe client behaviour
- [release-and-builds.md](release-and-builds.md) — packaging and FFmpeg profiles
- [entitlements-contract.md](entitlements-contract.md) — optional commercial entitlement (none required for free suite)
