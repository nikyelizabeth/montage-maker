# Task: 1.8.7 slice B - review gate (M87-REVIEW-B)

Status: queued
Model: sonnet
Id: M87-REVIEW-B
Release: 1.8.7
Lane: A
Size: small
Depends: M87-T03-B
Owns: docs/ review findings, test/ targeted regressions, exact reviewed in-scope files only
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; the targeted regressions; npm test and npm run build once before the last commit
Output: commit sha(s), review findings report with paths and evidence

Preservation: MT-5, RH-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508032-REVIEW-B.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Review every slice B commit since the previous release, security first: project compatibility, real-time work, latency, automation and parity, untrusted inputs, licence provenance, and the haiku UI and docs tasks. Done when findings cite paths and evidence, small fixes are validated, follow-ups are queued before QA, and no critical or high item stays open.

Journey: J1 (infrastructure); preserves every passing journey.

## Numbered checkpoints
1. Review the slice B commits against their queue files, starting with security and recovery paths. Done when findings are listed with file:line evidence.
2. Fix small findings with targeted regressions; queue the rest before QA. Done when the regression output is quoted.
3. Commit `1.8.7 music: M87-REVIEW-B ... (Claude)`. Use an independent review agent only at this gate, and never infer approval.

## Manager decisions
- Held in queue-hold as a gate file; the runner or planner promotes it.
- Sonnet only; never opus.
