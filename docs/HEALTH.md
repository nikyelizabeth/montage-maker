# Health trends and creator journeys

## Journeys (source availability audit, not runtime passes)

| Journey | Available | Partial | Not yet | Total | Runtime passing / possible |
|---|---|---|---|---|---|
| [J1 Musician](journeys/J1-musician.md) | 2 | 4 | 2 | 8 | 5 / 5 possible (1.6.16, [results](journeys/results/1.6.16.md)) |
| [J2 YouTuber / streamer](journeys/J2-youtuber-streamer.md) | 0 | 2 | 6 | 8 | unknown / not measured |
| [J3 Podcaster](journeys/J3-podcaster.md) | 0 | 3 | 4 | 7 | unknown / not measured |
| [J4 Filmmaker](journeys/J4-filmmaker.md) | 0 | 6 | 2 | 8 | unknown / not measured |
| [J5 Photographer / designer](journeys/J5-photographer-designer.md) | 0 | 1 | 4 | 5 | unknown / not measured |
| [J6 Writer / screenwriter](journeys/J6-writer-screenwriter.md) | 0 | 0 | 5 | 5 | unknown / not measured |
| [J7 Educator](journeys/J7-educator.md) | 0 | 1 | 4 | 5 | unknown / not measured |

These are stage definitions and code-availability classifications, not completed harness runs or quality scores. See journeys/README.md for mandatory save/close/reopen/hash evidence.

Journey status comes first.1.6.6 QA does not establish complete J1..J7 stage counts: recording/recovery/visibility and protected-audio subflows have evidence; legacy journey probe was partial and Documents unavailable. Counts are **not measured** until the queued journey harness records real save/close/reopen stages. Never turn sub-check counts into whole-journey completion or a studio9/10 claim.

| Version / evidence | Reliability | Performance | Maintainability | Test health | Operational independence |
|---|---|---|---|---|---|
|1.6.6 QA-1.6.6b (a4509bd) | No critical/high open in that gate; quit/lock/private/decoy18/18, capture/recovery15/15, protection27/27 across recorded suites | Two610s real-service runs;0 xruns/overruns and capture loss; writer/service growth within64MiB bound; >30min hardware soak untested | Honest hidden/unavailable controls; CARRY tasks retain unfinished behavior; no historical complexity baseline claimed | JS2174 pass/1skip; native39/39 plus recording14/14; typecheck/build/native build pass; visibility8/8 | release-auto backup/build/package/smoke/publish succeeded; human onboarding reproducibility not yet measured |
|1.6.7 development checkpoint e3b42ef (not release QA) | No new product code in scaffolding; no full journey result inferred | No new benchmark run | Boundary943files,2warnings,7type-inclusive components,0unresolved; per-module contracts/map | JS2192pass/1skip; fixture3/3; typecheck/build/map pass | CI configured; developer guide/env verification pending |
|1.6.9 QB Music benchmark 1 (2026-11-09, [results](benchmarks/real-world/music-1.6.9.md)) | No crash or data loss; 2-input capture 150 s: 0 lost/dropped/xruns; same-launch repeat export byte-identical; save/reopen hash equal | Export 3.5-3.8 s (8 s mix); page switch p95 11 ms under busy capture; RAM 475-563 MiB; native RT soak misses at 256/512 frames (reproduced, cause open) | Not assessed | Harness 12/12 + busy capture 8/8 + d18 journey 44/44 | REAPER reference not available (partial); 10-min/1-h soak, 32/64 tracks, plugins untested |

Sourced1.6.6 evidence: planning/reports/QA-1.6.6b.md and docs/benchmarks/daw-1.6.6-soak.md; published release result is in planning/release-result.md. Untested: physical4-channel input/device unplug, mixed-DPI/two-monitor restore, macOS/Linux and longer hardware soak. No results are extrapolated to those platforms.

At1.6.16,1.7.4,1.8.4,1.8.15 and1.9.0 record all five indicators with measured trends, debt/flags/recovery changes, benchmark regressions and operational independence. ME timing/CI/reproducibility metrics begin only when observed; empty means unknown, never zero.
