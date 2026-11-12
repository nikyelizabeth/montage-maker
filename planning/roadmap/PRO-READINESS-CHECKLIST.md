# Professional DAW readiness checklist (owner-approved 2026-11-07 03:38 PT)

Verification goals, not claims. Each item needs a documented test setup (hardware, OS, sample rate, buffer, workload) and acceptance numbers in docs/benchmarks/. Status: planned until a report proves it. Released features are not called "professional" in marketing/help until the matching items pass.

| # | Goal | First measured | Must pass before | Status (2026-11-09, evidence: docs/benchmarks/pro-readiness-1.6.9.md) |
|---|---|---|---|---|
| R1 | Stable 64 and 128 sample recording on supported hardware under documented workloads (8-16 inputs + 32 tracks) | 1.6.9 QB (3462) | 1.6.12 | partial: 10 min two-input capture through the streaming writer 8/8 (0 lost/dropped/xruns) on a null clock; 32/64-track playback at 128/256/512 measured; real-device 64/128 recording with 8-16 inputs untested |
| R2 | Correct audio and MIDI timing across tempo changes and timeline edits | 1.6.9 QB | 1.6.12 | partial: engine deadline misses measured (256/512 = 0 with the corrected pacer; 64-frame misses intermittent, single-block stalls, not proven engine cost); dynamic graph edits and repeated seeks under playback had no refused/late commands; tempo-change timing and MIDI timing not measured here; seek/loop (QB-seek-loop-soak-gap): loop boundary sample-accurate (0 wrong samples, 362 clicks) and 600 s loop + locate every 20 ms at 128 and 64 frames = 0 misses, 0 overruns, 0 late commands (quiet PC; no real device). Still open for R2: long real recordings, plugin-heavy sessions (1.6.10), low-buffer tests on real interfaces, documented failure/recovery |
| R3 | Accurate PDC incl. sidechains and complex buses (null tests) | 1.6.11 (E6 + ME-3) | 1.6.12 | planned |
| R4 | Plugin crash recovery without corrupting projects (all isolation modes) | 1.6.11 (E6b) | 1.6.12 | planned |
| R5 | Seamless recording, punch-in, loop takes and comping | 1.6.11 | 1.6.12 | planned |
| R6 | Repeatable offline exports, bit-identical/sample-accurate sync, repeat runs equal | 1.6.9 QB | 1.6.12 | partial: repeat export byte-identical for the qb-music-1 project and a 32-track project (sha256 equal); stems null -154.6 dB; sample-accurate sync against a second tool untested |
| R7 | Clean reopening of large projects (128 tracks, plugins, automation preserved) | 1.6.11 | 1.6.12 | planned (qb-music-1 reopen 8.7 s, small project only) |
| R8 | Long soak: 1 h and 8 h playback+recording at 64/128 samples, zero unexplained dropouts | 1.6.9 QB (1 h) / 1.6.12 (8 h) | 1.7.4 stabilization | partial, NOT passed: 1 h run done at 128 (46 misses) and 64 (466 misses) on a busy PC, RAM flat; misses are unexplained, idle-PC re-run pending; 8 h not run; recording during soak not run |
| R9 | Audio/video sync after seeking, looping and exporting (Combined projects) | 1.6.12 Combined | 1.7.4 | planned |
| R10 | Validated Windows, macOS and Linux behaviour on representative hardware | 1.6.10+ (each platform) | 1.9.x / 1.0 | planned |

Stress workloads (scale to the machine; record the machine): multitrack 32/64/128 tracks; 16-64 plugin instances (after 1.6.10); 8-16 simultaneous inputs; 48 kHz at 64 samples; dynamic graph changes during playback (add/remove tracks and effects); device disconnect/reconnect; repeated seek/loop. Every report states sample rate, buffer, track/plugin counts and hardware.
