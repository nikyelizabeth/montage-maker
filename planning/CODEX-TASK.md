## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (M87-AE2-soak)
Done: parity test (npm run test:adaptive ALL PASSED); device soak untested (owner not present); follow-up queued in queue-hold
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task: 1.8.7 slice D - AE-2 QUIET soak and flag default decision (M87-AE2-soak)

Status: done
Model: sonnet
Id: M87-AE2-soak
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-ui
Owns: test/, planning/app/checks/ AE-2 soak checks, docs/benchmarks/, docs/HEALTH.md, docs/FLAGS.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm run test:adaptive; planning/hw.ps1 soak-rt on the Solo 3rd gen under QUIET; offline-vs-live parity test; npm test and npm run build once before the last commit
Output: commit sha(s), soak report with dropout counts, parity result, flag default recommendation for the manager

Preservation: AE-2 (GO, conditional). Binding acceptance: docs/spec/2026-11-13-adaptive-audio-scheduling.md section 7 (soak regression) and section 9 item 6; 1.8.7 PLAN AE-2 item 5 (`git show HEAD:planning/queue/5080-PLAN-1.8.7.md`).

## Goal and acceptance
Soak the flagged-on adaptive path under QUIET on the Solo 3rd gen, and check offline-versus-live parity. Record the flag default decision for the manager. The feature ships only if the soak shows no new dropouts and sample-accurate parity; otherwise it stays behind the flag. Done when the soak output and the parity result are recorded with the hardware and QUIET state stated.

Journey: J1 regression only.

## Numbered checkpoints
1. Check whether the Solo 3rd gen and a QUIET environment are available. If not, record "untested" with the reason and keep the flag off. Done when recorded.
2. If available, run planning/hw.ps1 soak-rt with the flag on and the offline-versus-live parity test. Done when the output is quoted, with dropout counts and parity result.
3. Write the flag default recommendation (on or stay off) for the manager; do not flip the default here. Commit `1.8.7 music: M87-AE2-soak ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Never flip the default in this task; it is a manager decision.
- Never invent a soak result. Untested hardware is untested, not a pass.

## Manager decision (2026-11-21 14:44 UTC) - overrides the device soak
The owner is NOT present (no planning/OWNER-PRESENT). Treat the Solo 3rd gen and QUIET as NOT available: do not create planning/QUIET and do not run hw.ps1 soak-rt. Do the offline-vs-live parity test and automated tests only, record "device soak untested (owner not present)", keep the flag OFF, and queue planning/queue-hold/M87-AE2-device-soak-owner.md (Status: ready, Overlap-ok: yes) for an owner-attended session.
