# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: HW-SCARLETT-5-soaks-1h-8h
Release: process / hardware QA (proposal)
Lane: B
Size: large
Depends: HW-SCARLETT-2-wasapi-automated; prefer overnight window
Owns: soak scripts / docs/benchmarks / QA-MATRIX soak columns / planning/reports
Must-not-touch: engine changes to chase synthetic timer-stand-in scores; drivers/firmware; leave QUIET stale
Tests: planning/hw.ps1 soak-rt or device soak; QUIET pre + during (midpoint) + end checks

# Goal
Long-duration reliability on Scarlett Solo WASAPI (primary exclusive cell from matrix; shared optional): **1 h** then **8 h overnight** — xruns, overruns, drift, CPU, record-file integrity. If loopback cable still connected from M2, include bit-exact compare; else tone-out + null-check record integrity without claiming bit-exact.

## Checkpoints
1. Schedule overnight; QUIET; LANE-B-IDLE; pre-check PASS; re-verify driver versions. Done when: log quotes idle+GPU%.
2. Buffer stability: ≥10 min at every supported buffer from HW-SCARLETT-1; 1 h at 128 (or nearest) and at lowest offered. Done when: rows; 128 aims **0 overruns/h**; 64 aims **≤10 misses/h** only if device offers 64 else "untested: no 64".
3. 8 h overnight soak at primary cell with during-checks every ~2 h (or continuous monitor). Done when: PASS/FAIL/INVALID with full metrics; contaminated never used as verdict.
4. End QUIET → _to_delete; benchmarks + report.

## Manager decisions already made (plan)
- Reuse existing 128 / 64 pass bars; add real-device integrity bars from the plan.
- Contaminated overnight (agent/build/GPU spike) = INVALID, re-run.
- Real-device soak results outrank synthetic pacer soaks for engine change decisions.
