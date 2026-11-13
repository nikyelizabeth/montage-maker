# DAW-E6b: plugin hosting modes (AE-1)

Agent: claude-opus
Result: done

Journey status: Music Studio plugin journey unchanged for the default (Each alone = the as-built one-process-per-plugin path, the single-plugin host command line is unchanged in behaviour); the new Shared / Per track modes are opt-in. No passing journey stage regressed (full npm test, native plugin suites, in-app check below).

## What and why
AE-1 (planning/roadmap/ADDENDUM-AUDIO-ENGINE-2026-11-07.txt): selectable plugin hosting modes Shared / Per track (Grouped) / Individual, a per-plugin "Run alone" override, automatic isolation of plugins with a crash, hang or quarantine history, and restart of a crashed host with state restore. Design: docs/spec/2026-11-05-plugin-host-design.md section 16 (senior-engineer review on Sonnet: proceed with changes; accepted findings listed there).

Touched modules: native/audio-service (PluginHandoff.h, PluginHost.cpp, PluginHostSupervisor.h, Main.cpp, tests), src/shared/plugins (pluginSlotProtocol.ts, hostGroups.ts, slotPlan.ts), src/shared/audioProtocol.ts (protocol 19), src/main (audioPluginSlots.ts, pluginHosting.ts, pluginScanIpc.ts, audioPlaybackIpc.ts, storage.ts), src/preload, docs (spec section 16, SECURITY.md).

## Checkpoints
| # | What | Commit | Evidence |
|---|---|---|---|
| 1 | N host processes, assignment by token (shared / per track / individual) | d05a2be2 | mm-plugin-group-test: shared 3 plugins -> 1 pid, grouped 2 pids, individual 1 pid each; every plugin's audio exactly 0.5 x previous block (77/79 wet blocks each); unload keeps others; last member ends the process |
| 2 | Crash handling per host: bypass, restart, state restore, notice | d05a2be2 | crash stub (null write in processBlock) in group A: blamed (bypassed, crash counted, restarted ALONE), group mates restarted with state (b back at its gain 0.25), group B and individual plugins untouched (same pid, 151/151 wet blocks after recovery); kill blame; service test pluginHostingService (reason host-shared, shared flag) |
| 3 | Settings: global mode, per-plugin Run alone, auto-isolate from history; per profile, encrypted | 15e3847f | pluginHosting.test.ts 5/5 (policy, parse/caps, store round trip + broken file, relay move with live settings, read failure keeps the slot) |
| 4 | Measure memory per host + handoff cost per mode, choose default | 5746d907 | table below |
| 5 | UI, help, harness check | (final commit) | Plugins dialog: "Run plugins" Each alone / Per track / Shared + i, list note "Runs alone …", selected plugin: Run alone switch, crash history + Forget; help docs/help/music/plugins.md "Plug-in processes" + 2 images; in-app check 16/16 (below); jsdom pluginHostingPanel 1/1; UIREVIEW queued (35661) |

## Tests (verbatim totals)
- Full `npm test` (final): `ℹ tests 4113 · ℹ pass 4110 · ℹ fail 0 · ℹ cancelled 0 · ℹ skipped 3`. The first full run had 1 failure, fixed before the commit: `refusal texts never show the raw reason code` (test/pluginSlotTexts.test.ts:34, `host-shared` had no reason text -> added "Another plug-in in its host stopped.").
- `npm run build` ok; `npm run typecheck` ok; `npm run docs:map` regenerated.
- Native (after `npm run build:native`): pluginGroupNative 1/1 (mm-plugin-group-test ALL PASSED), pluginHostingService 1/1, pluginHostNative + pluginEngineNative + pluginInstrumentNative + pluginSlotService + pluginStateService 15/15 (existing suites after the host refactor and region version 3). The full `npm run test:native` list was NOT run as one command this session (the plugin-related files in it were run as listed); pluginGroupNative and pluginHostingService were added to it.
- Unit: pluginHosting 5/5, pluginHostingPanel 1/1, pluginSlotRelay + pluginSlotProtocol + pluginSlotTexts 18/18 and protocol tests (asioDevices, audioProtocolV2, pluginStateProtocol) green, windows 17/17.

## In-app check (`npm run harness:hosting`, planning/app/checks/daw-e6b-hosting.mjs, isolated MM_DATA) 16/16
Default "Each alone"; Shared kept after reopening the dialog (profile file); two sandboxed Mirage Stub Gain slots on Audio 1 both `shared` in one host while playing; test-hook kill of slot 1 -> slot 1 crashes 1, forced bypass, no longer shared (alone); slot 2 crashes 0, not bypassed, still shared and running; slot dialog shows "Bypassed after a crash" on slot 1 only; Plugins list marks the stub "Runs alone after a crash", details show "Runs alone after 1 crash", Forget, Run alone; hosting row fits the dialog at 1366x768. axe was not loaded in this harness run ("no axe"): a11y left to the UIREVIEW.
Shots: planning/app/shots/daw-e6b-hosting-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e6b-shared-ready-1366x768.png, daw-e6b-crash-isolated-1366x768.png (Mirage and Light read by me: controls readable, no clipping).

## Deviations / Codex decisions
- AE-1 text called Shared "the E1-E6 default"; as built it was one process per plugin. Default kept at Individual ("Each alone"): safest (containment), see cp4.
- Grouped = per track (one process per chain incl. its instrument); "per user group" grouping is not built (no UI for user groups exists).
- A hosting change applies at once: running slots move with their LIVE settings; a slot whose settings cannot be read is not moved (no data loss), it moves the next time the song opens.
- The crash history is written automatically when the service blames a plugin (not in a decoy session). It never contains paths or names (plugin uid + counters).
- Blame known limits (spec section 16): a fault inside a system DLL called by a plugin falls back to the busy flags; two instances of the same binary in one group share one module range.
- No concept board exists for the new controls; UIREVIEW queued instead of a fidelity side-by-side. HANDOFF/CHECKLIST not changed (DAW-E6b is a roadmap task outside the D-stage checklist).
- Memory per plugin in shared hosts: `memoryMb` on a slot is the whole process's (event flag `shared`); the mixer/load line shows it as is.

## Follow-ups
- planning/queue/35661-UIREVIEW-DAW-E6b.md (UI review).
- Quiet-PC re-run of the cp4 bench and a real-plugin comparison (needs MM_REAL_PLUGIN_TESTS with the owner's OK) before recommending Shared for big sessions.

## Manager: delete
- native/audio-service/src/PluginHost.cpp.tail.txt (stray untracked placeholder I created by mistake; not committed).

## cp4 measurements (8 Mirage Stub Gain, 256 frames @ 48 kHz, `node --import ./test/ts-hooks.mjs --test test/native/pluginHostingBench.test.ts`)
Not measured in QUIET mode (other lanes may have been busy): indicative, not a soak. Stub plugins are tiny; real plugins add their own runtime per process (UI toolkit, licensing, sample engines), so the memory saving per plugin grows with real plugins.

| Mode | Processes | Memory MiB (sum of private bytes) | MiB per plugin | Start all 8 (ms) | Handoff round trip, 1 active (median / p99 us) | 8 concurrent (median / p99 us) |
|---|---|---|---|---|---|---|
| Individual | 8 | 32 | 4.0 | 375 | 7 / 22 | 9 / 14 |
| Per track (2 x 4) | 2 | 12 | 1.5 | 109 | 7 / 32 | 8 / 15 |
| Shared (1 x 8) | 1 | 8 | 1.0 | 61 | 7 / 25 | 8 / 14 |

Live latency added per handoff is the same in every mode (each plugin keeps its own handoff region): effect 2 x block (512 samples = 10.67 ms at 256 / 48 kHz), instrument 1 x block.

**Default: Individual** (Codex decision). Grouping saves about 3 MiB and 40 ms start per plugin with the stub and costs nothing per block, but it trades crash containment: one crash restarts every plugin of that process (with their settings, edits since the last save may be lost, editors close). The safest option keeps the as-built containment; Shared / Per track are offered for big sessions of plugins the user trusts.
