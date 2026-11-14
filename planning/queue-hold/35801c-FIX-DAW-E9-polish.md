# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-E9-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E9-fix
Owns: src/renderer/src/store/clipStretch.ts (problem wording only), src/renderer/src/components/music/ClipStretchControls.tsx, planning/app/checks/daw-e9-stretch.mjs, docs/help/music/time-stretch.md, planning/app/shots/daw-e9-*, planning/reports/FIX-DAW-E9-polish.md
Must-not-touch: native/, src/main/ (audio engine, render, derive), src/shared/music/ (DSP, model, stretch plan), project format, undo, cache, any baseline

## Goal
Items left after the last DAW-E9 review round (planning/reports/UIREVIEW-DAW-E9-fix.md), held by the review-loop cap. Screen: Music Studio › Clip tab › Stretch & pitch group.

## Platform fit
Reuses: shared InspectorGroup, TextField, Select, Button, `ui-hint ui-tone-error`. Registers: nothing new (Ctrl K command stays in 3580b). Specialised: none. Tests: daw-e9-stretch check + existing clipStretch tests. New shared pattern: no.

## Checkpoints
1. (medium, N1) Readable error when the audio engine is not running. In the review's first check run the job "Stretch clip" failed and the group showed the raw internal text "engine not ready" (lower case, no next step). Map the engine errors that reach `applyClipStretch` ("engine not ready", "engine stopped", "timeout", and the shared ENGINE_STOPPED text) to one plain sentence in the renderer, e.g. "The audio engine is not running, so the clip could not be stretched. Nothing was changed. Check Audio in the status bar, then press Apply stretch again." Keep other problems unchanged. No change in src/main. Done when: a unit test in the existing clipStretch test file feeds each engine error to the mapping and gets the sentence; typecheck passes.
2. (low, N2) The check is robust: wait until the status bar shows "Audio: ready" (or a bounded timeout) before pressing Apply stretch; if the job fails, record `summary`/`problem` and take a shot `daw-e9-stretch-problem.png` instead of throwing `Cannot read properties of null (reading 'getBoundingClientRect')`. Done when: two consecutive runs of `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` print `pass: true`, quoted in the report.
3. (low, N3) Evidence for the error tone (L3): one shot of the problem line (forced invalid case or engine-stopped case) in Mirage and Light. Done when: both shots are read and listed in the report.
4. (low, N4, optional) Auto-reveal: when the Clip tab opens for an audio clip at 1366x768, the Stretch & pitch heading is not visible without scrolling the lower panel (the check scrolls it). If cheap, add a "Stretch & pitch" jump in the Clip tab header that scrolls the group into view; otherwise record "not done" with the reason. Never remove or reorder other Clip controls.
5. Help: if checkpoint 1 changes the wording, add one line to docs/help/music/time-stretch.md ("If the audio engine is not running, …"). Report with a difference table; run typecheck and the clipStretch tests.

## Manager decisions (already made by the reviewer)
- No further UIREVIEW round (cap reached). The manager signs off from the report.
- Labels stay "Stretch & pitch", "Apply stretch", "Remove stretch"; testids unchanged.
- L1 (old Clip NumberFields to shared fields), L4 (Ctrl K) and L5 (warp-marker UI) stay with 3580b / later polish; not in this task.
- The engine itself is not changed here; only the wording the user sees.
