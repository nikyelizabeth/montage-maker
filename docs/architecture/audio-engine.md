# Audio engine (mm-audio-service)

## Where to start

1. Contract: [`native/audio-service/README.md`](../../native/audio-service/README.md)
2. Product overview: [`docs/DAW-AUDIO-SERVICE.md`](../DAW-AUDIO-SERVICE.md)
3. ADR: [`docs/spec/2026-11-04-daw-engine-adr.md`](../spec/2026-11-04-daw-engine-adr.md)
4. TypeScript protocol: [`src/shared/audioProtocol.ts`](../../src/shared/audioProtocol.ts) (`PROTOCOL_VERSION = 8`)
5. Main client: [`src/main/audioService.ts`](../../src/main/audioService.ts)

The service is a native C++17 process (`mm-audio-service.exe`) built with JUCE 9.0.5 (vendored). Electron main talks to it over a named pipe / unix socket with length-prefixed frames. The renderer never talks to it directly.

## Key files

| Path | Role |
|---|---|
| `native/audio-service/src/Main.cpp` | Pipe protocol, device setup, JUCE callback → `Engine::render` |
| `native/audio-service/src/RtEngine.h` | Real-time core: queue, graph, transport, mixer + control `Controller` |
| `native/audio-service/src/RtThread.h` | Win32 RT priority / MMCSS / working-set / VirtualLock setup |
| `native/audio-service/src/Dsp.h` | Built-in insert DSP (must match `audioInserts.ts` type ids) |
| `native/audio-service/src/RecEngine.h` | Recording path |
| `native/audio-service/src/OfflineRender.h` | Offline / pull render |
| `native/audio-service/src/SourceHost.h` | Built-in instrument mailboxes (not VST) |
| `native/audio-service/src/PolySynth*.h`, `SamplerSource.h` | Built-in instruments (gated; see README) |
| `native/audio-service/src/Midi*.h` | MIDI queue / handoff |
| `src/shared/audioGraph.ts` | Graph description + validation |
| `src/shared/audioInserts.ts` | Insert types/params (`MAX_INSERTS = 6`, kinds 1–8) |
| `src/shared/audioDevices.ts` | Backend ids (`wasapi-*`, `asio`, …) |
| `native/audio-service/test/rt_test.cpp` | Headless RT tests → `mm-rt-test.exe` |

## Real-time rules (must not break)

Anything on the audio thread (`Engine::render` and callees, plus the device callback in `Main.cpp`):

1. **No locks** — no mutex, sleep, condition variables, or waiting atomics.
2. **No allocation** — no `new`/`delete`, growing vectors/strings, exceptions. Scratch buffers are fixed members (`kMaxBlock`).
3. **No I/O** — no pipe, file, log, or printf from the callback.
4. **Bounded loops** only (constants / published graph size).
5. **Graphs are immutable once published**; control thread reclaims after gen unused.
6. Cross-thread data: **SPSC rings + atomics / seqlock** only.
7. Timing is a function of **absolute output sample count** (block-size independence).
8. Every pipe value is **range-checked** before it enters the queue.

`rt_test` fails if `render()` allocates (counting `operator new` under `RtGuard`).

Video-only projects must not start this service. Music Studio / `--instruments` gates product instrument paths; `--test-hooks` is for tests only.

## Graph and workers

- Control thread builds / validates a graph (`setGraph`), publishes it; audio thread swaps with a short crossfade.
- Transport, track/master levels, and inserts (`setInsert`) are commands drained on the audio thread without alloc.
- Stall recorder (`Engine::stalls`) publishes worst blocks under a seqlock for soak diagnostics (`SOAKSTALL` / `TRACKSSTALL`).
- Offline / pull paths share the same engine interpretation where possible (preview–export agreement).

There is **no** plugin-host process in-tree yet; third-party plugins must not load inside the audio callback (see [plugin-host.md](plugin-host.md)).

## Where to add a DSP effect or instrument

### Built-in insert (FX)

1. Append a new type in [`src/shared/audioInserts.ts`](../../src/shared/audioInserts.ts) **and** matching native code in `Dsp.h` (same type id, param order/defaults).
2. Wire `setInsert` / project persistence; keep ids **append-only** — never renumber existing 1–8 (Gate G4: [`planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md`](../../planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)).
3. Prove with `test/audioInserts.test.ts` (table vs native header) + native DSP tests.

### Built-in instrument

- Extend `SourceHost` / `PolySynth*` / `SamplerSource` paths; zones use already-loaded clip handles (no paths/bytes on the wire).
- Respect prepare → activate → retire lifecycle and memory budgets (`SamplerBudget`).
- Do not invent a second post-master renderer; stay inside the existing track/master/insert engine.
- Read the instrument-graph specs under `docs/spec/2026-11-06-*.md` before integrating.

### Third-party plugin

- Out of scope for this process — goes to the future plugin host, never into the RT callback.

## Protocol versioning

- `hello` negotiates `min(client, server)`; requests that need a newer version are refused with "needs protocol N".
- Frame layout: 4-byte LE length of (type + payload), type `0` = JSON, `1` = binary PCM (`FRAME_JSON` / `FRAME_BINARY`).
- Caps: `MAX_JSON_BYTES`, `MAX_BINARY_BYTES` in `audioProtocol.ts`.
- Bump `PROTOCOL_VERSION` only with validators on both TS and native sides; keep older peers negotiating.

## How it's tested

| Command / target | What |
|---|---|
| `npm run build:native` | Builds service + `mm-rt-test` (+ other native test exes) |
| `npm run test:rt` | Runs `mm-rt-test.exe` (alloc guard, block independence, …) |
| `npm run soak:rt` / `soak:rt:buf` / `soak:rt:1h*` / `soak:rt:tracks` | Long soaks; use QUIET PC / `planning/hw.ps1` when measuring |
| `npm run soak:rt:device*` | Real-device soaks (`MM_RT_DEVICE_SOAK_S`, `MM_RT_DEVICE_FRAMES`) |
| `npm run test:native` | Node tests under `test/native/*.test.ts` |
| `native/audio-service/test/*` | `dsp_test`, `rec_test`, `midi_test`, `sampler_test`, synth tests |

Hardware / RT via `planning/hw.ps1` (lane B mandatory; preferred elsewhere). Contaminated soaks (builds running in parallel) are invalid.

## Rules you must not break

- RT checklist above; never wait on IPC/disk/locks/renderer from the callback.
- No keys, profile paths, or protected plaintext in the service.
- Recording recovery fallbacks stay until proven unnecessary.
- New native engine / process = owner gate ([build-vs-assemble.md](build-vs-assemble.md)).
- ASIO publish gate is separate ([release-and-builds.md](release-and-builds.md)); WASAPI must remain supported.
