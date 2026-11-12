## STATE (updated 2026-11-12 by claude)
Last commit: see git log (UX-shared-curve-editor part 1)
Done: cp1 overlap check, key clipboard (copy/paste between clips and music), help page
Next action: follow-up queue/3554eb-UX-shared-curve-editor-b.md (shared curve component, editable arrangement automation, harness, shots)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-shared-curve-editor
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: medium
Depends: UX-extensible-ui-architecture
Owns: src/renderer (related components), src/main (only what this needs), test/, docs/help
Must-not-touch: native/ audio callback code

## Goal
Owner 2026-11-07 05:32 PT (roadmap/ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md, suite editing upgrades). SE-5 one shared keyframe/curve editor lane under any clip for video motion, effect parameters and audio automation: same handles, easing presets, multi-select, copy/paste between video and audio; replaces duplicated editors via the component library (behaviour preserved, reachability test passes); tests. Visual target: concept canvas boards Combined/Main/VideoEditor v2.1.

## Checkpoints
1. Check existing code/tasks for overlap and extend instead of duplicating.
2. Build it with the shared component library, registries, theme tokens and the taskbar-safe rule (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md).
3. Tests as listed in the goal; harness screenshots; feature reachability test passes.
4. Report planning/reports/UX-shared-curve-editor.md, Status: done.
