## STATE (updated 2026-11-07 by Claude)
Last commit: (CP1 commit follows this edit) shared studio accent tokens (STUDIO_ACCENT) + top-bar line + wash
Done: CP1 (shell style + token wiring; accent registry test 2/2; typecheck clean; qaUi 6/6; workspaceMode 6/6)
Next action: CP2 harness screenshots Home/Music/Video/Combined vs V4 PNGs, then full npm test + build, then report planning/reports/UX-shell-accent-line.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: haiku
Id: UX-shell-accent-line
Release: 1.6.8
Lane: A
Size: small
Depends: UX-unified-shell
Owns: src/renderer (shared TopBar / shell styles, tokens)
Must-not-touch: native/, export pipeline, project data format

## Goal
Owner 2026-11-07 18:33 PT (V4 boards, planning/designs/concept/*V4.png): under the shared top bar add a 2 px gradient line in the active studio's accent colour fading to transparent, plus a very faint radial accent wash behind the top-left of the workspace. Token-driven (studio accent registry), no per-studio CSS copies; turned off with reduced transparency / high contrast.

## Checkpoints
1. Shell style + token wiring, unit/visual test for each studio accent.
2. Harness screenshots of Home, Music, Video, Combined vs their V4 PNGs in planning/reports/UX-shell-accent-line.md; typecheck, targeted tests, full npm test + build. Status: done.
