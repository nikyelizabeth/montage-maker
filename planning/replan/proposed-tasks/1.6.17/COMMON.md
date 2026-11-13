# 1.6.17 Core editing workflow - binding text for every task in this folder

Every task file says "Common: COMMON.md". When the manager places a file in planning/queue, this text is appended verbatim to it.

## Audit result (2026-11-13, PLAN-core-editing-workflow, grep of src/shared/montage and renderer components)
The timeline model is the montage model: Arrangement > Scene > ScenePanel (lane) > ClipInstance (`src/shared/montage/model.ts`), not a free multi-track NLE. Every "track" feature below maps to scene panels (lanes) and the music track; do not build a second model.
Already built (tasks add only what is missing, never repeat):
- ripple remove `montage/ripple.ts` (rippleRemove); split `edit.ts` splitClip; slip `edit.ts` slipClip; trimClipStart; moveClips; insertClips; replaceClipSource; fillPanel; freezeFrameAt; setClipSpeed (0.25..4, reverse, freeze) `speed.ts`.
- point + range markers (`markers.ts`: t, end?, name, color, note; MP4/MKV chapter export; markersCsv, markersText; marker.* ops; MarkersPanel.tsx).
- clip `muteAudio`, `gain`, `alts` (takes), `timeAnchor`; panel `link`, `opacity`, `z`; preview PreviewPlayer.tsx / PreviewPanels.tsx; TimelineView.tsx.
Not found by the audit (to be re-verified by each task's checkpoint 1): source monitor / program monitor split, in/out marking with 3/4-point ops, roll trim, slide, dynamic J/K/L trim, track lock / sync lock, disable clip, edit index, match frame, subclips, split edits (L/J), burn-in, generators, credits, waveform vertical zoom, per-lane meters, high-fps conform, clip normalize/gate.
Patents: see CURRENT-RULES "PATENTS". Every task below carries a `Patent:` line; features copied from other products use only the forms in planning/legal/PATENT-CHECKLIST.md (magnetic = ripple + sync lock + link groups; alternates = take lanes; scrub = click-drag, no hover skimming).

## Rules (all tasks)
- Read docs/MAP.md + README/contract of each touched module; reuse the operation layer (src/shared/oplayer, every edit = an op with undo and one undo step per gesture), the single command registry (src/shared/commands.ts, Ctrl K + shortcuts via keymap), shared components/tokens (docs/design-system), jobs, central media access.
- Preview and export must agree (frame-exact; test with an old fixture and a pixel/frame compare). New persisted fields: optional, safe defaults, unknown-field preservation, older builds ignore them, versioned migration + backup per EN-3/RH-1; old projects open and render unchanged (add a test).
- Protected media stays encrypted everywhere (thumbnails, waveforms, caches, history); video-only projects never start the audio service; RT audio thread never waits.
- UI: ux-guidelines, Quick/Standard/Pro never hide data, every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), 100/125/150/200% scale, taskbar-safe, a11y zero critical; help text behind "?" not paragraphs; every control has a priority tier; keyboard-first (every action reachable by key and Ctrl K).
- Licence-free only: own code or MIT/BSD/Apache; no GPL/AGPL; record in docs/DEPENDENCIES.md.
- Every user-visible feature: docs/help page + COVERAGE entry + real harness screenshots (desktop test-window mode); newly possible journey stage = fixture tutorial.
- Checks while working: npm run typecheck + the covering test files; full npm test + npm run build once before the LAST commit of the task. Quote real output.
- UI tasks of Size medium/large queue ONE UIREVIEW (template planning/templates/UIREVIEW-TEMPLATE.md); Size small do a self-review in the report.
- Commit: `1.6.17 <area>: <Id> ... (<Agent>)` per validated checkpoint; add `[major]` only on the final commit of a user-visible major feature. Update STATE, HANDOFF/CHECKLIST at stage end. Never touch master, tags, main checkout, stable data, runner files.
- Numbered checkpoints: 1 audit + exact symbols + test plan; 2 build; 3 verify, help, MAP, commit.
