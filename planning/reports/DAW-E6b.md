# DAW-E6b: plugin hosting modes (AE-1)

Agent: claude-opus
Result: (in progress, see the final section)

## What and why
AE-1 (planning/roadmap/ADDENDUM-AUDIO-ENGINE-2026-11-07.txt): selectable plugin hosting modes Shared / Per track (Grouped) / Individual, a per-plugin "Run alone" override, automatic isolation of plugins with a crash, hang or quarantine history, and restart of a crashed host with state restore. Design: docs/spec/2026-11-05-plugin-host-design.md section 16 (senior-engineer review on Sonnet: proceed with changes; accepted findings listed there).

Touched modules: native/audio-service (PluginHandoff.h, PluginHost.cpp, PluginHostSupervisor.h, Main.cpp, tests), src/shared/plugins (pluginSlotProtocol.ts, hostGroups.ts, slotPlan.ts), src/shared/audioProtocol.ts (protocol 19), src/main (audioPluginSlots.ts, pluginHosting.ts, pluginScanIpc.ts, audioPlaybackIpc.ts, storage.ts), src/preload, docs (spec section 16, SECURITY.md).

## Checkpoints
| # | What | Commit | Evidence |
|---|---|---|---|
| 1 | N host processes, assignment by token (shared / per track / individual) | d05a2be2 | mm-plugin-group-test: shared 3 plugins -> 1 pid, grouped 2 pids, individual 1 pid each; every plugin's audio exactly 0.5 x previous block (77/79 wet blocks each); unload keeps others; last member ends the process |
| 2 | Crash handling per host: bypass, restart, state restore, notice | d05a2be2 | crash stub (null write in processBlock) in group A: blamed (bypassed, crash counted, restarted ALONE), group mates restarted with state (b back at its gain 0.25), group B and individual plugins untouched (same pid, 151/151 wet blocks after recovery); kill blame; service test pluginHostingService (reason host-shared, shared flag) |
| 3 | Settings: global mode, per-plugin Run alone, auto-isolate from history; per profile, encrypted | 15e3847f | pluginHosting.test.ts 5/5 (policy, parse/caps, store round trip + broken file, relay move with live settings, read failure keeps the slot) |
| 4 | Measure memory per host + handoff cost per mode, choose default | (cp4 commit) | table below |
| 5 | UI, help, harness check | | |

## cp4 measurements (8 Mirage Stub Gain, 256 frames @ 48 kHz, `node --import ./test/ts-hooks.mjs --test test/native/pluginHostingBench.test.ts`)
Not measured in QUIET mode (other lanes may have been busy): indicative, not a soak. Stub plugins are tiny; real plugins add their own runtime per process (UI toolkit, licensing, sample engines), so the memory saving per plugin grows with real plugins.

| Mode | Processes | Memory MiB (sum of private bytes) | MiB per plugin | Start all 8 (ms) | Handoff round trip, 1 active (median / p99 us) | 8 concurrent (median / p99 us) |
|---|---|---|---|---|---|---|
| Individual | 8 | 32 | 4.0 | 375 | 7 / 22 | 9 / 14 |
| Per track (2 x 4) | 2 | 12 | 1.5 | 109 | 7 / 32 | 8 / 15 |
| Shared (1 x 8) | 1 | 8 | 1.0 | 61 | 7 / 25 | 8 / 14 |

Live latency added per handoff is the same in every mode (each plugin keeps its own handoff region): effect 2 x block (512 samples = 10.67 ms at 256 / 48 kHz), instrument 1 x block.

**Default: Individual** (Codex decision). Grouping saves about 3 MiB and 40 ms start per plugin with the stub and costs nothing per block, but it trades crash containment: one crash restarts every plugin of that process (with their settings, edits since the last save may be lost, editors close). The safest option keeps the as-built containment; Shared / Per track are offered for big sessions of plugins the user trusts.
