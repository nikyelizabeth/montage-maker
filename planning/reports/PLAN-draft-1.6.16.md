# PLAN-draft-1.6.16

Agent: codex
Result: done
Status: done

Journey status: planning only; no new journey stage or product test claimed passing. Current compositing substeps serve J1/J2/J3/J4/J7; future J5/Image and Capture/Documents/Live integrations retain explicit dependencies.

## What and why
Created a draft release plan in planning/roadmap/drafts/1.6.16: 17 tasks plus overview, verbatim source archive, raw-byte source checksum manifest and machine-readable task index. Headers include Lane/Owns/Must-not-touch/Tests/Depends/Size/Model/Output and numbered bounded checkpoints with concrete done-when evidence. The X1-X5 originals are copied verbatim in full, including the stricter full-suite-twice and actual preview/export pixel comparison requirements. Source/acceptance routing is in 00-overview.md.

Audit found existing layers/blends/backgrounds/presets and distinct video-second/music-sample marker models. Reuse these, no second pipeline. No compositor-decision.md exists (Test-Path returned False); no matching completed prototype report was found in targeted planning/reports search. Codex decision: current WebGL/Canvas preview plus FFmpeg export and encrypted offline/cached paths; E04 remains the existing experiment and I05 is excluded pending explicit G-GPU owner approval. Architecture target approval is not adoption approval.

All seven scope areas preserved: X1 keying, X2 keyframed vector masks, X3+ST-1 PiP/split templates, X4 logo/SVG/watermark, X5 stabilisation, SF-3 adjustments and SW-10 markers. ARCH-7/ENG-P, I04 and T03 are explicit. Source archive preserves all PLAN-mandated incorporation documents and applicable cross-cutting acceptance. Dependencies on earlier unreleased 1.6.12..1.6.15 work must be verified at activation.

Codex decision: SW-10 ships available Video/Music adapters and shared contract here; full capture/stream/script acceptance stays partial until actual later studio integration. Overview assigns exact residual acceptance to 1.6.17 CP-3, 1.6.18 timecode links, 1.7.0/1.7.1 markers and requires Lane A to carry it into their tasks at promotion. No fake unavailable studio screen or mock journey satisfies that acceptance.

Readiness check: compatible versioned registry/model extensions, explicit coordinates/time/colour/alpha, cost/RoI/halo and per-profile cache ownership fit existing architecture. No engine/process/migration or 32K capability introduced. No new measured constraint to write outside ownership. D-005 protected-derived-path audit is the relevant MT-1 debt work; flag retirement and recovery fallbacks reviewed at health checkpoint. Broader debt refactors not relevant here. Health review includes five indicator trends, whole-suite benchmark summary, DR and clean human-build exercise.

## Files and coverage
- 4005-CP-PQ8-refresh.md - CP-PQ8-refresh
- 4001-CP-contract-audit.md - CP-contract-audit
- 4010-CP-X1-chroma-key.md - CP-X1-chroma-key
- 4015-CP-X2-masks.md - CP-X2-masks
- 4020-CP-X3-ST1-templates.md - CP-X3-ST1-templates
- 4025-CP-X4-overlays-watermark.md - CP-X4-overlays-watermark
- 4030-CP-X5-stabilisation.md - CP-X5-stabilisation
- 4035-CP-SF3-adjustment-layers.md - CP-SF3-adjustment-layers
- 4040-CP-SW10-markers.md - CP-SW10-markers
- 4041-CP-PQ4-help-onboarding.md - CP-PQ4-help-onboarding
- 4042-CP-PQ3-i18n.md - CP-PQ3-i18n
- 4043-CP-PQ7-demo.md - CP-PQ7-demo
- 4044-CP-health-review.md - CP-health-review
- 4045-REVIEW-1.6.16.md - REVIEW-1.6.16
- 4047-QA-1.6.16.md - QA-1.6.16
- 4048-prep-1.6.16.md - prep-1.6.16
- 4049-R-release-1.6.16.md - R-release-1.6.16

## Actual verification (planning checks only)
Executed a Python structural/source-preservation check through PowerShell; exit code 0. Actual output:

```text
Draft headers/models/checkpoints/range: 17/17 checked
Unique task IDs/prefixes: 17/17
Original X1-X5 verbatim suffixes: 5/5 checked
Source SHA256: 26/26 checked
Overview task links: 17/17 checked
Tracked git status: clean
Validation: PASS (0 errors)
```

Product tests/typecheck/build/native/harness: not run; active task says Tests: none (planning only). Planned Tests in task files are future requirements, not pass claims. Screenshots: none; no app UI changed. MAP read; regeneration unnecessary because no source or contract changed. No independent product review needed for this planning-only output; significant-risk implementation and release QA review requirements are preserved in generated tasks.

## Commits and scope
Output: no commits (all output is ignored planning material; task forbids tracked edits). Entry branch lane-b; clean tracked status at entry and validation; HEAD 3c1b15b DAW-D9: add instrument picker and bounce screenshots to the instruments help page (Claude). No queue/queue-b, tracked file, source, native, test or release-map edits. Explicit task-report/status/log bookkeeping is the sole exception to draft-directory ownership, as requested by the active task. Nothing published, installed or activated.

## Follow-ups and deviations
Lane A must refresh audited source/dependencies, ownership and exact tests when promoting. A risky upper-bound release warrants split assessment: proposed key+mask+adjustment slice, then PiP/logo/stabilisation+markers, each with full gates/help/demo. No renumbering/new release created because Lane B cannot edit authoritative map/queues. Seven feature tasks remain, no criteria dropped. Support tasks 4041..4044 supplement override feature slots and precede mandated 4045/4047/4048/4049 gates. Draft Status is intentionally draft, not queued.

No owner decision requested for this draft. Any future G-GPU/new-data/existing-data/media production adoption remains subject to its explicit owner gate. Missing vidstab filter is an activation-time capability check with blocked options and honest hidden controls, never a silent FFmpeg change.
