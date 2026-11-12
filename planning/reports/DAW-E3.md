# DAW-E3 VST3 hosting + bus negotiation — report

Agent: claude-opus
Result: partial (split at execution per the task's Sizing rule; remainder in 3530a / 3530a1 / 3530b / 3530c)
Date: 2026-11-10

## Journey status
No creator journey changes yet: nothing user-visible was added (no UI, no service wiring). Music Studio journeys unchanged.

## Split (recorded per "Sizing")
- E3a effects: cp1 bus negotiation, cp2 shared-memory handoff, cp3 host process + supervisor — DONE here. Remaining E3a wiring (service insert slot, main/renderer, export rule, in-app check) -> `planning/queue/3530a-DAW-E3a2-service-integration-effect-inserts.md` (+ `3530a1-UIREVIEW-DAW-E3a2.md`).
- Sandboxed (LPAC) plugin load -> `3530b-DAW-E3c-lpac-plugin-load.md` (measured known limit, below).
- E3b instruments + MIDI -> `3530c-DAW-E3b-instruments-midi.md` (the handoff already carries MIDI and the instrument dry path).
- Original text saved: `planning/roadmap/tasks/DAW-E3-original.md`.

## What / why (touched modules)
- `src/shared/plugins/busNegotiation.ts` (shared/plugins, pure): `negotiateBus(trackLayout, category, scanLayouts)` -> exact / subset (unprocessed channels pass through dry, named in the notice) / lossless upmix (default DAW-C1 routing both ways, refused if any plugin output would be lost in the fold) / refusal with a message. Aux/sidechain buses: disabled and reported.
- `native/audio-service/src/PluginHandoff.h` (native, header-only, no JUCE): region layout (header, ToHost/FromHost slot rings, 64-byte aligned, values only from negotiation), `HandoffClient` (audio thread: no alloc/locks/waits; one-block latency; exact per-slot stamps `generation<<40 | seq+1`; late/missing/odd block -> dry line of the same latency, never stale data; 32-sample fades; NaN/Inf/denormal/clamp sanitising with counters; MIDI cap 1024 with drop counter; lockstep offline mode that FAILS on a dead host), `HandoffServer` (host side, in-order with skip-ahead).
- `native/audio-service/src/PluginHost.cpp` -> `mm-plugin-host.exe` (packaged beside the service): one VST3 per process, maps the inherited region, loads the validated path (uid match), main bus = negotiated channels, aux buses disabled, status + latency + failure detail via the region header, stdout/stderr to NUL, `SetDefaultDllDirectories`, no error/crash dialogs.
- `native/audio-service/src/PluginHostSupervisor.h` (service control thread only): `HostedSlot` creates unnamed inheritable mapping + auto-reset event, launches via RH-2 `mmsb::launch` with exactly those two handles, waits for ready (bounded), `poll()` detects death/hang (heartbeat), force-bypasses the blamed slot, restarts with a NEW region generation under `RestartGuard` (3 in 60 s, 250 ms doubling backoff, then unavailable), retires old regions only after 2 audio blocks. One host per plugin (sandboxed default: one container per plugin id + hash); grouping is 3566-DAW-E6b on top (AE-1: nothing assumes a single host).
- Test-only: `test/host_stub_gain.cpp` (JUCE VST3, gain 0.5, never shipped), `test/plugin_handoff_test.cpp`, `test/plugin_host_test.cpp`; CMake targets + `scripts/build-native.mjs` fallback list; `package.json` packaging line + `test:native` entry.

## Commits
- 8d09b349 cp1 bus/channel-layout negotiation + table tests
- 56582b15 cp2 service-host shared-memory block exchange + native tests
- 6acc5805 cp3 mm-plugin-host.exe + HostedSlot supervisor + stub gain VST3
- (this commit) report, follow-up queue files, log, STATE, Status done

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginBusNegotiation.test.ts`: tests 10, pass 10, fail 0 (5.1 + stereo-only -> stereo subset, C/LFE/Ls/Rs pass through, reported; 7.1 + {2,6} -> 5.1, Lrs/Rrs pass through; no layouts -> refused; stereo + 5.1-only -> refused (LFE would be lost); mono + stereo -> upmix; instrument; sidechain notice).
- `test/pluginHandoffNative.test.ts`: pass 1/1, "ALL PASSED" (layout validation, stub gain real-time, late block, crash + new-generation restart incl. stale-generation stamps ignored, sanitising, odd block + no allocation, instrument + MIDI cap, lockstep, threaded host: `wet 1580, dry 1032, fade 387, late 1032` — every dry block a counted late block).
- `test/native/pluginHostNative.test.ts` (real child process): pass 1/1, "ALL PASSED":
  - refusals: `6 channels: layout-refused`, `missing: load-failed`; bad quote/uid/block refused.
  - offline lockstep through the real host: 200 blocks bit-exact 0.5 x input; dead host -> block fails.
  - trusted containment real-time: `blocks 173 wet 171 dry 0 fade 1 late 0`; host killed: `dead host: wet 0 dry 52 fade 0` (callback kept running); `poll -> ready, crashes 1, restarts 1`; stays bypassed until re-enabled; `re-enabled: wet 87`.
  - sandboxed (LPAC): `ui limits off: load-failed host exit 67 detail 10 win32 5`, `ui limits on: load-failed ... win32 5` -> `KNOWN-LIMIT` (clean, reported refusal; no hang, no crash).
- `test/native/pluginSandboxNative.test.ts` (RH-2 hostile probe): ALL PASSED, unchanged.
- `npm run typecheck`: clean. `npm run docs:map` regenerated each commit. `npm run lint:boundaries`: pre-existing warnings only.
- NOT run this session: full `npm test`, `npm run test:native`, `npm run build` (task not finished; they run before the last commit of 3530a per the rules).

## Known limit (measured, not hidden)
Inside the Less-Privileged AppContainer the plugin module does not load: Win32 error 5 (access denied) from LoadLibraryEx, with job UI limits on or off, and with the stub built against the static CRT too (experiment reverted). The host itself starts in the container and maps its region, so the denied object is the plugin module or one of its dependencies. Until 3530b fixes it, a Sandboxed plugin is refused with a reason; only a user-elevated Trusted plugin (confirmed warning; never in protected projects/sessions) would load. Nothing is user-visible yet, so no user can hit this.

## Codex decisions
- Pass-through of unprocessed channels counts as "carried" (no channel dropped); the notice names them. Split/downmix is a user choice for later.
- Effects need main in == main out; mono-in/stereo-out layouts are not offered automatically.
- Exact-count match uses the track's own arrangement (scan only knows counts; the host verifies with setBusesLayout and reports layout-refused).
- A late block switches to dry from the block's first sample (no wet data to fade from; stale data is never repeated); fades apply when the wet block exists (forced bypass, recovery).
- Host status through the region header (no control pipe): smaller attack surface for E3a; E4/E5/E7 (state, editors, params) add a validated control channel.
- One host process per plugin by default (sandbox containers are per plugin + hash).

## Security notes
Host receives: two inherited handles (unnamed mapping, unnamed event) and the plugin path + numbers on its command line; no key material, no other paths, no environment changes beyond the RH-2 launcher. Service never reads frames/channels/MIDI counts from host-writable memory; host output sanitised; generation stamps stop a stale host. senior-engineer review of the E3 wiring design is checkpoint 1 of 3530a (new IPC surface).

## Readiness check (Track B)
Engineering: building blocks tested (pure, headless native, real child process). Not ready for users: no service/UI wiring (3530a), sandboxed load blocked (3530b), no instruments (3530c). Public-release readiness: n/a (dark, behind musicStudio when wired).

## Manual checks needed (owner, later)
Representative real VST3 plugins on hardware once 3530a/3530b land (not possible yet: no UI path).

## Follow-ups
3530a, 3530a1, 3530b, 3530c (planning/queue/).

## Deviations
- In-app check not done (no UI path exists yet) -> 3530a cp5.
- HANDOFF/CHECKLIST not updated: the stage step is not complete.
