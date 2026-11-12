# DAW-E3b: hosted VST3 instruments on instrument tracks

Agent: claude-opus
Result: partial (code scope done; the audible in-app check is blocked by a pre-existing gap and moves to follow-up planning/queue/3530ca-DAW-E3d-sandboxed-slot-staging.md)

## Journey status
Music Studio -> hosted instrument: scan -> choose the instrument for an instrument track -> plays the track's MIDI while the song plays and in exports.
- Native/service/offline render: proven by native tests (sample-exact MIDI offsets, one block latency, crash -> silence + restart, offline lockstep sample-exact, host death fails the render).
- In-app UI path: proven (scan, picker, Instrument slot, honest refusal note).
- In-app audible playback: NOT proven. A sandbox-scanned plugin (effect or instrument) is refused in the app with `launch-failed` (see Finding H1). No regression of a passing journey stage by this task; the gap came with DAW-E3c2 (sandboxed scan now succeeds, so "Scan as Trusted" is no longer offered).

## What / why (checkpoints)
| cp | commit | what |
|---|---|---|
| 1 | da75e902 | test-only stub instrument VST3 (MirageStubInstrument, never shipped), hosted as kind "i" |
| 2a | f61d1d78 | SourceHost PluginInstrumentSource: routed MIDI -> handoff block, one block latency, cap counted, all-notes-off on gaps |
| 2b + 4 | ea91beec | protocol 14 (slot -1 = track instrument), service instrument slot + offline lockstep render |
| 3a | 4a80ffab | main relay: first instrument slot of a track -> slot -1, attachSamplers plugin:true |
| 3b | 142d8249 | renderer Instrument picker in PluginSlotsDialog (instrument tracks only; replaces the first instrument slot in place, one undo step), Instrument tag + Level slider, own not-running texts, refused/unavailable shown as not processing; hostedSlots: instruments only on type 'instrument' tracks; "The track is silent." instead of "Audio passes through." for instruments; help plugins.md "Instruments on a track"; harness daw-e3b-instrument.mjs |
| 5 | (this commit) | in-app check run, report, follow-ups |

Touched modules: native audio-service (SourceHost, RtEngine hook, PluginHostSupervisor, Main.cpp plugin slots), src/shared/audioProtocol.ts, src/shared/plugins/slotPlan.ts, src/main/audioPluginSlots.ts, src/renderer/.../music/PluginSlotsDialog.tsx (+ one prop in Mixer.tsx, outside Owns), docs/help/music/plugins.md.

## Tests (this session, real output)
- `npm run typecheck`: ok.
- `node --test test/pluginSlotRelay.test.ts test/pluginSlotProtocol.test.ts`: 12 pass, 0 fail.
- `npm test` first run: exit 1; the failing test name was cut off by the truncated output (not identified). Rerun with the dot reporter, same files and options: 3993 tests, all passed, exit 0. Treat as one unidentified flaky failure.
- `npm run test:native`: tests 96, pass 94, fail 0, skipped 2 (real ASIO open, real installed plugins; both need owner/QUIET). Includes pluginInstrumentNative "ALL PASSED" (cycles 0-2 exact, cap 20 -> 4 dropped, kill -> silence -> restart, offline lockstep) and pluginSlotService "plugin instrument slot in the real service: live ready + crash, offline render sample-exact".
- `npm run build`: ok. `npm run build:native`: ok.
- `npm run docs:map`: regenerated (1755 files).

## In-app check (cp5) - `npm run harness:instrument`, isolated MM_DATA, 1366x768
8/14 passed:
- PASS Lead MIDI strip; Tools > Plugins opens; scan lists MirageStubInstrument as Found (Instrument); strip chips open "Plugins on Lead"; picker lists the instrument ("Built-in synth (choose a plugin)" first); slot added and marked Instrument; test kill hook ok; track silent.
- FAIL slot ready while playing: state `refused`, text "MirageStubInstrument could not start (launch-failed). The track is silent." -> latency, meter > 0.05, crash notice, Re-enable checks fail as a consequence.
- Shot (Read): planning/app/shots/daw-e3b-instrument-ready-1366x768.png shows the dialog: slot "MirageStubInstrument / Instrument / Remove", Level 100 %, the refusal note, "Instrument: Playing: MirageStubInstrument (choose to replace)", "Insert plugin...". Crash shot daw-e3b-instrument-crash-1366x768.png was taken but shows no crash (the host never started); not reviewed further.
- `planning/hw.ps1 check` could not run this script (plain node, no TS loader for src/shared/music/starter.ts); used `npm run harness:instrument` instead.
- Comparison: `npm run harness:inserts` (E3a2 effects) 2/4: it still expects the pre-E3c2 sandbox refusal ("Scan as Trusted offered"), now stale.

## Findings
- H1 (HIGH, pre-existing since DAW-E3c2, not caused by E3b): in the app a sandboxed slot launches mm-plugin-host.exe from the build/install folder and the plugin from its own folder; an LPAC container cannot read either, so `mmsb::launch` fails -> `launch-failed`. The native tests pass only because mm-plugin-host-test stages host + plugin into a Mirage-owned folder with grantContainerReadExecute; pluginSlotService.test.ts only launches trusted:true. Since E3c2 sandbox-scanned plugins are no longer offered "Scan as Trusted", so they cannot run on tracks at all (effects too). Cause inferred from the launch path and the native test's staging requirement; the exact Win32 error is not surfaced (HostedSlot::lastError is never reported or logged). Follow-up: 3530ca (stage like the scanner, surface the error, sandboxed service test, fix both harnesses).
- L1: the refusal note shows the raw reason name ("launch-failed"); 3530ca surfaces a readable reason; UIREVIEW may comment.

## Codex decisions
- Did not work around H1 by launching sandbox-scanned plugins unsandboxed or re-offering Trusted: that would weaken the sandbox gate. Staging is security-sensitive (new data path + ACLs) and needs its own senior-engineer review -> separate task.
- Instrument "Level" reuses the slot's `mix` field (the instrument has no dry signal, so mix = output level; native source applies it); no project format change.
- An instrument slot on an audio track or the master is kept in the project and shown "Not running" (safest: keep data).

## Follow-ups (queue)
- planning/queue/3530c1-UIREVIEW-DAW-E3b-instruments-midi.md (UI review of the picker)
- planning/queue/3530ca-DAW-E3d-sandboxed-slot-staging.md (H1 + completes the audible E3b in-app check)

## Deviations
- Outside Owns: Mixer.tsx (one prop `instrumentTrack`), package.json (`harness:instrument` script), instrumentLive.ts/audioPlaybackIpc.ts (cp3a, already reported), audioProtocolV2/asioDevices version pins (cp2b).
- UI fidelity side-by-side: there is no board for the instrument picker; the dialog reuses the E3a2 component and shared ui (Select, Slider, Button, Notice). Left to the UIREVIEW.
