# ARCH-render-graph-and-planner (3514n)

Agent: claude-opus
Result: done
Journey status: no journey changed. Design + prototype only; no product code, no shipped output change.

## What and why
Owner 2026-11-09: a better media-rendering architecture, promoting only measured wins. Found that `src/main/render.ts` already is a
three-level content-addressed graph (clip segments → lanes → scene composites, 8 GB LRU, crash-safe `.part` + rename, protected jobs in a
private folder). The design names that graph and adds only what the measurements support.

Deliverables:
- planning/design/RENDER-ARCHITECTURE.md: items 1–7 (interface, graph, cache, deliverables, planner, local render service, research notes).
- planning/adr/ADR-004-render-graph.md: decisions.
- planning/app/checks/render-proto/ (not shipped): graph-bench.test.mjs (benchmark), planner.mjs + planner.test.mjs, proto-lib.mjs.
- planning/reports/render-proto-results.{md,json}: measured rows.
- Build tasks: planning/queue/3514na-PERF-export-picture-stream-cache-remux.md, planning/queue/3514nb-PERF-export-shared-compose-deliverables.md.

## Measurements (synthetic loop-heavy 16-panel 1080p, 20 s at 30 fps, i9-10900K 20 threads, x264 veryfast as today, 2 rounds, NOT quiet)
| Row | Wall ms | CPU s | RSS MB |
|---|---|---|---|
| A today full (single scene) | 4130 | 36.8 | 1109 |
| B compose → raw pipe → encoder | 5248 | 60.8 | 1225 |
| C lossless master x264 qp0 / FFV1 (200.7 / 209.1 MB) | 2325 / 3264 | 18.4 / 29.3 | 837 / 871 |
| C deliver from master | 2876 | 38.4 | 734 |
| C quality change: today / from master | 3749 / 2744 | 31.3 / 32.1 | 1098 / 725 |
| D audio change: today / remux | 3796 / 54 | 36.0 / 0.02 | 1109 / 35 |
| E 4 deliverables: separate / one compose + split / from master | 12329 / 9183 / 9607 | 103.1 / 78.8 / 105.7 | 1111 / 2206 / 740 |
| F one panel changed: today / overlay on master | 3759 / 3252 | 33.9 / 35.2 | 1110 / 774 |

Bit-exact (decoded MD5) against today's output: every row true (B, C, C-FFV1, quality, D video + audio, E split and master ×4, F).

## Decisions (ADR-004)
- Promote: picture-stream cache + audio/container remux (≈70×) → 3514na; shared compose for several deliverables (−26 % wall, −24 % CPU) → 3514nb; planner strategy + plain reason folded into both.
- Contract only: codec-neutral FrameStream/PcmStream/SinkCaps; FFmpeg encoders stay fused (the process boundary costs +27 % wall, +65 % CPU).
- Reject for now: lossless master (600 MB/min, 1.37×), one-panel patch (1.16×, unsafe with cross-panel looks), frame-level export cache.
- Design only: local render service (new loopback IPC surface ⇒ senior-engineer review + manager gate before code). Not queued.
- Codex decision (safest): build tasks keep today's path as fallback, new key family only, no UI change (UI follow-ups written by the build tasks with UIREVIEW files).

## Tests
- `node --import ./test/ts-hooks.mjs --test planning/app/checks/render-proto/graph-bench.test.mjs`: tests 1, pass 1, fail 0 (191.8 s).
- `node --import ./test/ts-hooks.mjs --test planning/app/checks/render-proto/planner.test.mjs`: tests 8, pass 8, fail 0.
- No product code changed: typecheck / full npm test / build not needed (planning/ only). MAP unaffected.

## Not done / follow-ups
- Real 16–40-panel project fixtures not measured (synthetic sources, one 16-panel shape): 3514na/3514nb re-measure on a real fixture before enabling.
- Compose-heavy project (HDR tone map, many transitions) not measured: the only case where a lossless master might win.
- Local render service: proposal only (RENDER-ARCHITECTURE.md §6); manager to place a design-review task if wanted.
- 3514k's proposed scale-before-split / loop-segment reuse still awaits placement (planning/replan/proposed-tasks/PROPOSED-export-shared-scale-and-loop-segments.md).
- No reviewer agent run (design-only, no product code; the build tasks touch the export pipeline and should get qa-engineer at their end).
