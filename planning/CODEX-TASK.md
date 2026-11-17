## STATE (updated 2026-11-16T17:00 by claude-opus)
Last commit: 86ac34d7a (cp1); cp2+cp3 commit in progress
Done: cp1 per-step tooltips; cp2 check 7 themes x 1366/1440 + real-key focus shot, passAll both sizes, 30 shots Read; cp3 Dry/wet rendered before Oversampling (fx/InsertEditor.tsx); cp4 help wording unchanged -> no md/offline help change
Next action: cp5 report + full npm test once + final commit
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-R12b-ME4-oversample-dynamics-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-ME4-oversample-dynamics
Owns: src/shared/audioInserts.ts (labels/tooltips only), src/renderer/src/components/music/fx/*, docs/help/music/effects.md, planning/app/checks/me4-oversample-dynamics.mjs, planning/app/shots/me4-os-*, planning/reports/FIX-R12b-ME4-oversample-dynamics-review.md
Must-not-touch: native/, src/renderer/src/ui/* (shared library), planning/reports/fidelity/SIGNOFF.md, any baseline
Patent: none known

# Goal
Fix the medium findings of planning/reports/UIREVIEW-R12b-ME4-oversample-dynamics.md (Music > Mixer > "Effects on <track>": compressor / limiter / saturation Oversampling 1x / 2x / 4x / 8x). Small UI task: self-review in this task (Read the shots, difference table in the report). Review-loop cap: NO second UIREVIEW; leftover minor polish goes to planning/queue-hold.

## Platform fit
Reuses: SegmentedControl (`TabItem.title` already supported), `oversampleParam`, OVERSAMPLE_LATENCY_FRAMES / limiterLatencyFrames. Registers: nothing new. Specialised: none. New shared pattern: no (an optional per-step tooltip on ParamSpec, read by the existing segmented branch).

## Checkpoints
1. Tooltip with the cost of each factor (finding 1). Add an optional per-step tooltip to the oversample ParamSpec (e.g. `stepTitles`) and pass it as `title` on each SegmentedControl item in InsertEditor's segmented branch. Text short, neutral, no paragraph in the editor: 1x "No oversampling: no added latency"; 2x/4x/8x "Less aliasing; adds N samples of latency and about Fx the CPU" with N from OVERSAMPLE_LATENCY_FRAMES (compressor/saturation) â€” for the limiter either the limiter's own extra latency or a generic "adds latency" wording; never a wrong number. Applies to saturation, compressor and limiter alike.
   Done when: a unit test (test/insertEditor.test.tsx or test/audioInserts.test.ts) asserts each Oversampling pill has a non-empty title naming latency; typecheck clean.
2. All-themes + keyboard evidence (finding 2). Extend planning/app/checks/me4-oversample-dynamics.mjs THEMES to Mirage, Studio, Hardware, Light, Gray, Pink, High contrast; shoot compressor + limiter at 1366x768 and 1440x900; one shot with keyboard focus on the Oversampling group (Tab to it, Right arrow) showing the focus ring; one shot hovering a pill showing the tooltip if the harness can capture it (else assert the title attribute).
   Done when: check passAll, and you Read every new image and list per theme: label readable, selected pill distinct from unselected, focus ring visible, nothing clipped.
3. Compressor row (finding 3, low, only if cheap inside fx/*): Dry/wet should not float half-cut beside Oversampling at 1366x768 (e.g. keep Dry/wet in the knob rows or give Oversampling its own full row). If it needs shared grid/ui changes, skip and note it.
   Done when: re-shot compressor at 1366x768 Read and the row reads cleanly; or a one-line skip reason in the report.
4. Help: docs/help/music/effects.md Oversampling bullet mentions the tooltip only if wording changed; regenerate offline help if the md changes.
5. Report planning/reports/FIX-R12b-ME4-oversample-dynamics-review.md with the self-review difference table (finding | before | after | fixed/skipped-with-reason), tests (real output), shots. Targeted tests + typecheck per checkpoint; full npm test once before the last commit.

## Manager decisions (from the review)
- Oversampling stays in the generic grid after Stereo mode / Peak mode (priority tier accepted); no Advanced tier is to be invented here.
- Compressor needing an inner scroll at 1366x768 is acceptable.
- Duplicate `ui-tab-<value>` ids in shared Tabs and the compressor's empty right column are polish backlog, out of scope.
