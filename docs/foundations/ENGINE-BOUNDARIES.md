# Engine boundaries (Foundations Stage 1 — verify)

**Status:** verified documentation (FC5-engine-boundary-verify), 2026-11-10.  
**Scope:** record what already exists. **Do not rebuild engines here.**  
**Related:** `planning/replan/FOUNDATIONS-PLAN.md` §1.5; `planning/adr/ADR-003-montage-audio-engine.md` (KEEP); `native/audio-service/README.md`; `src/main/ipcGuard.ts`; `test/rtIsolation.test.ts`; `test/windows.test.ts`.

## Fault-domain diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Electron renderer (UI / studios)                                        │
│  — no native audio callback; talks only via preload → guarded IPC       │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ guardedHandle / broadcast (ipcGuard)
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Electron MAIN (control plane + shared I/O)                              │
│  projects / keyring / jobs / render orchestration / ffmpeg spawn        │
│  audioService supervisor (pipe client)                                  │
│  worker threads (peaks, images) + optional utilityProcess (embed)       │
└───────┬───────────────────────────────┬─────────────────────────────────┘
        │ named pipe (JSON protocol)    │ child process (argv + stdio)
┌───────▼────────────────────┐   ┌──────▼──────────────────────────────┐
│ mm-audio-service.exe (OOP) │   │ ffmpeg / ffprobe children            │
│  control thread: pipe I/O  │   │ (export, analyse, encode/decode)     │
│  audio thread: mmrt render │   └─────────────────────────────────────┘
│  NEVER waits on IPC/disk/  │
│  locks/renderer            │
└────────────────────────────┘
```

| Domain | Process / thread | Isolation today | Primary code refs |
|---|---|---|---|
| Audio RT | `mm-audio-service.exe` audio callback / null clock | **OOP + RT rules** | `native/audio-service/src/Main.cpp` (`audioDeviceIOCallbackWithContext`, `runNull`); `RtEngine.h` (`render`, `renderBlock`, SPSC, `ClockSnap`) |
| Audio control | same EXE, control/`tick` thread | Pipe + atomics only into RT | `Main.cpp` `tick` / `reportTransport`; `src/main/audioService.ts` (`launch`, `launchAsClient`) |
| Electron main | Node main process | Shared for project + export | `src/main/projects.ts`, `jobs.ts`, `render.ts`, `ffmpeg.ts`, `index.ts` |
| Renderer | Chromium renderer(s) | No bare `ipcMain`; no audio thread | preload → `guardedHandle` / `broadcast` via `ipcGuard.ts` |
| FFmpeg | OS child processes | Fault-isolated encode/decode | `src/main/ffmpeg.ts` (`spawnFfmpeg`); callers in `render.ts` / library paths |
| Utility | Node worker threads; optional `utilityProcess` | Same app, not RT | `src/main/workers/*`; `src/main/index/embedMain.ts` |

## RT isolation (verified)

Rule (product + CURRENT-RULES): the real-time audio thread never waits on IPC, disk, locks, or the renderer. Commands reach it only through the lock-free SPSC queue; position reports are built on the control thread from atomics.

| Check | Evidence |
|---|---|
| Source scan of callback / render | `test/rtIsolation.test.ts` — forbids `sendJson`, file I/O, mutex/wait/alloc patterns in callback + `render`/`renderBlock` |
| Native behavioural proofs | `native/audio-service/test/rt_test.cpp` via `npm run test:rt` / `hw.ps1 test-rt` (hardware / QUIET when required) |
| Written checklist | `native/audio-service/README.md` “Real-time rules” |

**Stage 1:** keep these tests green; add no new waits on the RT path. Engine replacement is out of scope (ADR-003 KEEP).

## ipcGuard / bare-IPC scan (verified)

`src/main/ipcGuard.ts` is the only module that may touch `ipcMain`, construct app `BrowserWindow`s, or send to windows directly. All handlers go through `guardedHandle` / `guardedOn`; delivery uses `broadcast` / `sendTo`.

Enforcement: `test/windows.test.ts` — `"only ipcGuard touches ipcMain, creates windows or sends to a window directly"` walks `src/main/**/*.ts` (except `ipcGuard.ts` / `windows.ts`) and fails on bare `\bipcMain\b`, bare `new BrowserWindow(` (except sandboxed `pickerRole.ts`), and `win?.webContents.send(`.

## ADR-003 KEEP (Stage 1)

`planning/adr/ADR-003-montage-audio-engine.md`: **KEEP** Montage-owned `mmrt` graph; **reject Tracktion**; **do not** replace JUCE I/O in Stage 1. Formalise interfaces on paper; no PRODUCTION MIGRATION. FC5 records this decision — it does not authorise native rewrite.

## Honest gaps (not silent PASS)

These are **known shared-main couplings**, candidates for later Foundations stages (not Stage 1 rebuilds):

| Gap | Why it matters | Stage candidate |
|---|---|---|
| Project open/save/crypto still in Electron main | Crash/fault in main can take project I/O with the UI shell | Stage 4/5 (with FC2 recovery already Stage 1) |
| Export / jobs / render orchestration in main | Same process as UI + security brokers; FFmpeg children help encode faults only | Stage 4/5 / FC6 headless eval (deferred implement) |
| Video preview/compositor path not an OOP “video service” | No separate video-engine process analogous to `mm-audio-service` | Later private stages after Combined evidence |
| Worker threads / utilityProcess share the app lifetime | Useful offload; not hard fault domains for export/project | Document only unless measured need |

Audio OOP + RT isolation = **PASS**. Shared main for project/export/video = **documented gap**, not a silent pass.

## What Stage 1 must not do

- Replace `mmrt` / adopt Tracktion / rewrite JUCE device I/O.
- Weaken or quarantine `rtIsolation` / `test:rt` / ipcGuard bare-IPC scan.
- Move product UI or invent a new major architecture under this verify task.
