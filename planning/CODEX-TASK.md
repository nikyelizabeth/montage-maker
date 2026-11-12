## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (UX-clip-alternates)
Done: model+ops, commands, inspector group, timeline mark, help, tests
Next action: none here; remainder is queue/3554ec-UX-clip-alternates-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-clip-alternates
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: medium
Depends: UX-extensible-ui-architecture
Owns: src/renderer (related components), src/main (only what this needs), test/, docs/help
Must-not-touch: native/ audio callback code

## Goal
Owner 2026-11-07 05:32 PT (roadmap/ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md, suite editing upgrades). SE-3 alternates stacked on a clip: add alternate shots / vocal takes / music cues to one clip, cycle with a shortcut even during playback, stacked-edge badge with count, pick-final, undo; works in Video, Music and Combined; project format stores alternates without breaking older projects; tests. Visual target: concept canvas boards Combined/Main/VideoEditor v2.1.

## Checkpoints
1. Check existing code/tasks for overlap and extend instead of duplicating.
2. Build it with the shared component library, registries, theme tokens and the taskbar-safe rule (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md).
3. Tests as listed in the goal; harness screenshots; feature reachability test passes.
4. Report planning/reports/UX-clip-alternates.md, Status: done.
