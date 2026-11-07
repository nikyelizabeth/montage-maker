## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.7 platform: PQ-9b preview fps check, inconclusive)
Item 1 attempt: pq9b-preview-fps.mjs ran twice, inconsistent (15.2 / 5.3 frames/s, clock stalled, 1 s render gaps = throttled harness window); fps and clean open time stay unmeasured with reasons in budgets.json. Remaining items are done; finish with report + npm run bench:budgets + full npm test.
Done: item 6 (bench:coldstart, warm-cache 923 ms); item 2 idle VRAM 253.7 MiB; item 3 cache after export 0.8 MiB (export fixed in dd9700b); item 5 installer 246756692 B / unpacked 852901596 B; item 4 done: pq9b-video-only-no-services.mjs passes for start + library import + real video project export (no spawn log, no helper processes)
Next action: item 1 clean in-app open time + preview fps, VRAM during preview/export (all need project-driving sampling; open time currently 9.8 s incl. relaunch so left unmeasured)
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning/app/checks/*.mjs and a help png are not mine)

# Task

Status: ready
Id: PQ-9b-budget-instrumentation
Release: 1.6.7
Lane: A
Model: sonnet
Size: medium
Owns: scripts/bench, planning/app/checks, test/, docs/benchmarks/budgets.json
Must-not-touch: native/ sources, release/runner scripts
Tests: npm run bench:budgets; npm run typecheck; npm test
Depends: PQ-8-9-hygiene-budgets

Follow-up of PQ-8/9 (planning/reports/PQ-8-9-hygiene-budgets.md "unmeasured" list). Measure what can be measured on this PC, through the harness and the hardware lock (planning/hw.ps1 check ...):
1. Project open time and preview fps: add harness instrumentation (test hooks only) and record real numbers in budgets.json.
2. VRAM: sample GPU memory during preview/export in the harness (Windows performance counters via a node/powershell script under scripts/bench, run through npm run); record.
3. Cache total after a fixture export.
4. PL-2 test: photo-crop and video-trim jobs must not start the audio service, plugin scan, AI runtime or Live engine (assert process/service starts).
5. Installer size: run `npm run dist` (bare, no arguments: builds the dev installer into dist-dev with --publish never; it can never upload without --upload + GH_TOKEN). Record installer and unpacked sizes in budgets.json.
6. Cold start: add `npm run bench:coldstart` (scripts/bench/coldstart.mjs: launch the built app with a fresh MONTAGE_USER_DATA under %TEMP%, time process start -> first window ready via the existing test hooks, 1 run, write the result into docs/benchmarks/coldstart-latest.json with the boot time). The lane A runner calls it automatically once after every Windows restart (true cold file cache, no admin rights). In this task also run it once now and record it as `warm-cache start` so both numbers exist; budgets.json takes the cold value when the post-reboot run has produced one. Commit each checkpoint `1.6.7 platform: PQ-9b ... (<agent>)`, report, Status: done.


## Manager (2026-11-06 22:40 PT)
Paused behind the export regression fix (3424x0). Continue from STATE after it is done. `npm run dist` (bare) is now allowed.
