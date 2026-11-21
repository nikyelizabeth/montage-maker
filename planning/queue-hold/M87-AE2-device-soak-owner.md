# Task: 1.8.7 AE-2 device soak, owner-attended (M87-AE2-device-soak-owner)

Status: ready
Model: sonnet
Id: M87-AE2-device-soak-owner
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-ui
Overlap-ok: yes
Owns: test/, planning/app/checks/ AE-2 soak checks, docs/benchmarks/, docs/HEALTH.md, docs/FLAGS.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm run test:adaptive; planning/hw.ps1 soak-rt on the Solo 3rd gen under QUIET (flag on)
Output: commit sha(s), soak report with dropout counts, flag default recommendation

## Goal
Run the soak deferred by M87-AE2-soak (owner was not present). Binding acceptance: docs/spec/2026-11-13-adaptive-audio-scheduling.md section 7 and section 9 item 6.

## Checkpoints
1. Needs the owner present (planning/OWNER-PRESENT) and M87-AE2-ui landed. Confirm Solo 3rd gen, record driver version. Done when recorded.
2. Create QUIET, run `planning/hw.ps1 soak-rt` with the adaptive flag on, plus the live-vs-offline parity check on the real path. Move QUIET to planning/_to_delete/ before ending. Done when output with dropout counts is quoted.
3. Write the flag default recommendation for the manager; never flip the default here. Also investigate the post-switch residual seen in `test:adaptive` (max diff 0.083 at 21 ms pre-roll).

## Manager decisions
- Never invent a soak result. Never flip the default.
