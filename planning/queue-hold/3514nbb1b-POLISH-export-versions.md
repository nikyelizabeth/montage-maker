# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-export-versions
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UIREVIEW-UX-export-several-versions
Owns: src/renderer/src/components/ExportEstimate.tsx, src/shared/exportGoals.ts, planning/app/checks/ux-export-versions.mjs, planning/app/shots/ux-export-versions-*, docs/help/video/export-estimate-and-assistant.md (+ images), planning/reports/POLISH-export-versions.md
Must-not-touch: src/main/render.ts, src/main/sharedOutputs.ts, native/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Visual polish left after the one fix round of the "Also make" review (review-loop cap: parked in queue-hold; the manager re-queues it).

## Checkpoints
1. "How it's made" with one shared strategy (review item 6): when every row has the same label and reason, show it once ("All 3 files: Made together (i)").
   Done when: a unit test on `strategyItems` shows one item for identical rows, three for different ones; in-app check asserts it.
2. Long GPU encoder label in the Normal summary line ("NVIDIA NVENC on NVIDIA GeForce RTX 4080"): shorten in BOTH the summary and the estimate row from one helper (e.g. "NVIDIA NVENC"), device name only in Estimate details.
   Done when: test shows summary and estimate use the same helper output; in-app GPU run asserts summary ends with the short label.
3. Disabled "Also make" state shot (Part) in mirage/light/hc at 1366x768; added to the help page.
   Done when: three shots exist and the help page shows one.
4. Item 7 (dialog-wide theme sameness of studio/hardware) only if the Export window theme task does not cover it; otherwise record "covered by <task>".

## Manager decisions (already made)
- Summary line takes the estimate's encoder label (3514nbb1a); keep one source of truth.
- "Also make" stays visible but disabled for Part / Each panel, ticks kept (3514nbb1a).
