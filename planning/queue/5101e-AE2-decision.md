# Task: 1.8.7 slice D - AE-2 adaptive scheduling decision record (M87-AE2-decision)

Status: queued
Model: sonnet
Id: M87-AE2-decision
Release: 1.8.7
Lane: A
Size: small
Depends: M87-daw-ui
Owns: planning/roadmap/DEFERRED-FEATURES.md, docs/spec/2026-11-13-adaptive-audio-scheduling.md (decision section only), docs/ spec decision evidence
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck (decision-only task; no product code)
Output: commit sha(s), decision record

Preservation: AE-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508055-AE2-decision.md lines 16-37; 00-overview.md lines 31-41 (AE-2 register); the AE-2 implementation list in the 1.8.7 PLAN, `git show HEAD:planning/queue/5080-PLAN-1.8.7.md` (AE-2 section, items 1-5).

## Evidence (verified at writing time)
- planning/reports/PROTO-adaptive-audio-scheduling.md exists (commit da9ec60ff). Result: done. Recommendation: GO, conditional: ships dark behind a flag; default off until a QUIET soak passes.
- Design: docs/spec/2026-11-13-adaptive-audio-scheduling.md; open items section 9 items 1-6.
- The 5080 PLAN is in HEAD (added by da9ec60ff) but is not in this working tree. Read it with git show; its AE-2 section (items 1-5) is the implementation scope split across M87-AE2-classify, M87-AE2-preprocess, M87-AE2-plugin-host, M87-AE2-ui and M87-AE2-soak.

## Goal and acceptance
Record the GO decision with its conditions so the AE-2 tasks have a binding reference. Done when the decision section in the design doc and the DEFERRED-FEATURES.md row "AE-2 default-on" are committed.

Journey: none new (decision task).

## Numbered checkpoints
1. Re-check the report and design doc on this branch, and quote the verdict lines. Done when quoted in the report.
2. Record the decision: AE-2 is GO-conditional and ships dark. Add the "AE-2 default-on" row to planning/roadmap/DEFERRED-FEATURES.md (reason: no QUIET soak yet on the Solo 3rd gen; unblock: QUIET soak passes with no dropouts and sample-accurate parity; owner decision: only if the default change is itself a gate change). Done when the row and the decision section are committed.
3. Owner gate check: a fixed worker pool inside the existing engine is existing compatible scheduling and needs no owner gate. Any new process, new engine, or change to a release or security gate is recorded as "needs owner" and not implemented. Done when the check is written in the report.
4. Commit `1.8.7 music: M87-AE2-decision ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- GO is conditional: no default-on change in this task.
- Use the design doc and the git HEAD AE-2 section as the requirement source; never invent requirements.

## Manager decision (2026-11-21 14:45 UTC)
Real hardware (Scarlett Solo, Komplete Kontrol, QUIET RT soaks, test:rt on a device) only when planning/OWNER-PRESENT exists and is dated today. Without it: never create planning/QUIET, null-device/automated checks only, record "device part untested (owner not present)" and queue the device part to planning/queue-hold/<id>-device-owner.md.
