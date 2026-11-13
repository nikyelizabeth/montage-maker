# Plugin host (design — not implemented in this tree)

## Where to start

**Status:** design only. There is **no** `native/plugin-host/`, **no** `mm-plugin-host.exe`, and no scanner binary in this worktree. Implementation tracks DAW-E2 (scanner), E3 (VST3), E4 (state), E6 (latency).

Authoritative design: [`docs/spec/2026-11-05-plugin-host-design.md`](../spec/2026-11-05-plugin-host-design.md)  
Engine ADR context: [`docs/spec/2026-11-04-daw-engine-adr.md`](../spec/2026-11-04-daw-engine-adr.md) (hosting supersedes “editors in the service process”).

Built-in instruments use in-process mailboxes in [`native/audio-service/src/SourceHost.h`](../../native/audio-service/src/SourceHost.h) — that is **not** VST hosting.

## Key ideas (planned)

```
Electron main ──ARCH-1 pipe──► audio service
                                  ├──► plugin-host (loads VST3, owns editor HWNDs)
                                  └──► scanner (one plugin file per short-lived run)
```

| Piece | Responsibility |
|---|---|
| **Audio service** | Supervises host lifetime (spawn, ping, restart, job-object kill); never loads plugins itself |
| **Plugin-host** | `processBlock`, state save/restore, native editor windows |
| **Scanner** | Load one file, read description, exit; crash/timeout → quarantine |
| **Renderer** | Never talks to host; main relays open/close/state through the service |

## Mailboxes / shared memory (seqlock-style handoff)

- One SHM region per hosted slot chain (current-user ACL, random name / inherited handle — never a guessable fixed name).
- Bounded SPSC rings with **atomic sequence counters**; wake via auto-reset event the host waits on.
- **Audio callback never waits on the host:** write input, post event, read the block due this callback.
- Late/missing host block → **bypass** (dry / silent for instruments), count underrun / `hostLate`; never repeat stale data, never block, never allocate.
- Offline render may lockstep-wait (not on a device callback).

## Crash / hang blame

- Host death detected via process handle, pipe/event timeout, or heartbeat in SHM.
- On crash: restart host (backoff + restart limit), **bypass affected slots**, visible notice naming plugin + track; transport/recording/other tracks keep running.
- After restart: reload state blobs except plugins blamed for the crash (stay bypassed until user re-enables).
- Hung `processBlock` (missed N deadlines) = kill + restart (same as crash).
- Crash loop → all plugin slots bypassed; built-in processing and video unaffected.
- **Recording is never routed through the host before capture** (service writes takes from its input).

## State restore

- Opaque versioned blob (magic, format version, plugin id/version, size + bytes). Cap (default 16 MiB/slot).
- Stored with the project; missing plugin → placeholder keeping the blob.
- Unknown future blob versions kept untouched.
- Protected profiles: state encrypted with project data; **no keys or media paths to the host**.

## Editor windows

- Native child windows **owned by the host** (not Electron).
- Closed on profile lock/logout or service stop.
- Main validates editor open/close IPC (`musicStudio` gate, editor role) before relaying.

## Security boundary (must not break when built)

- No Library keys or key material in host/scanner (args, env, messages, SHM).
- Host/scanner get **no paths outside the plugin’s own folder**.
- No plaintext temp media for protected content; logs carry no protected paths/names.
- Host untrusted: length/type checks; bad messages count as crash.
- Formats staged honestly (VST3 first; AU/CLAP/LV2 planned/untested until implemented). Licence verification before bundling SDK headers/notices.

## How to change this safely

1. Do not load plugins inside `mm-audio-service` or on the audio callback.
2. Treat the design doc as the contract; reopen latency/process decisions only with measured evidence (`planning/roadmap/ARCHITECTURE-READINESS.md` when present).
3. New process architecture = owner gate ([build-vs-assemble.md](build-vs-assemble.md)).
4. Real third-party plugin tests are **opt-in** (`MM_REAL_PLUGIN_TESTS=1`, manager + owner scheduled) — stubs only in routine CI ([harness-and-tests.md](harness-and-tests.md)).

## How it's tested (when implemented)

Until binaries exist: design review + protocol/security unit tests on the relay side only. Planned: scanner quarantine fixtures, host crash/restart drills, underrun counters, state round-trip, PDC/latency agreement with offline render. Real plugins: opt-in suite only.

## Related stubs

- [capabilities.md](capabilities.md) — `native-plugins` as a capability kind
- [resource-reporting.md](resource-reporting.md) — host RAM/VRAM in process budgets
