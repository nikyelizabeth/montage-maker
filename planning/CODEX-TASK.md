## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp1 part 7: music canvases, preview, store/layers+scenes, text/draw marked; allowlist now 4 files, 403 lines)
Done: cp1 parts 1-6 (see git log); cp1 part 7 (ArrangementLanes, Canvases, SampleSlices, compositor, engine, monitorPainter, layers, scenes, text/draw marked with reasons)
Next action: remaining allowlist: styles.css (180 colour, 216 fontSize lines: replace with tokens from ui/tokens.css), music/insertStrip.css (2) + pianoRoll.css (4) fontSize, ui/Gallery.tsx (1); then Mirage+Light harness shots, then cp2 full test/build/report.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-app-wide-design-standard-d2
Release: 1.6.8
Lane: A
Size: large
Depends: UX-app-wide-design-standard-d
Owns: src/renderer (Documents, Inspector, panels/docking/detached windows, onboarding, help viewer), scripts/design-check-allowlist.json, docs/help, planning/app/checks, docs/spec
Must-not-touch: native/, export/render pipeline, security/encryption logic, saved project data

## Goal
Remainder of UX-app-wide-design-standard-d: checkpoints 1 and 3. Checkpoint 2 (`npm run design:check`, allowlist scripts/design-check-allowlist.json, test/designCheck.test.ts) is done in commit 07c05eb9.

## Checkpoints
1. Documents editor chrome, Inspector, panels/docking/detached windows, onboarding and help viewer use the shared components/tokens (docs/design-system/). Each change lowers the matching counts in the allowlist (`npm run design:check -- --update` only after counts went down). Done when: `npm run design:check` passes and Mirage + Light harness screenshots exist for each screen (planning/app/checks, one or two checks).
2. Full `npm test`, `npm run build`, harness checks and export parity pass; report with before/after screenshots per screen; set parent UX-app-wide-design-standard done. Done when: outputs quoted in planning/reports/UX-app-wide-design-standard-d2.md.

## Manager decisions (already made)
- design:check is a ratchet: counts per file may only go down; new raw colours/font sizes need a token or a `design-check-allow` marker with a reason.
- Report: planning/reports/UX-app-wide-design-standard-d2.md.


Manager note 2026-11-07 09:58 PT: the conflict markers you saw came from lane B's automatic rebase rewriting the shared planning folder every minute; lane B is now halted. This file on disk is clean and authoritative: continue UX-app-wide-design-standard-d2 from STATE. DAW-UI-polish-b is long done; ignore it. If git shows planning/CODEX-TASK.md modified, just include it in your next commit.
