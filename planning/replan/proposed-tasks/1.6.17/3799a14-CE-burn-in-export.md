# Task

Status: proposed
Model: sonnet
Id: CE-burn-in
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/shared/montage (burnIn.ts new), src/main/render.ts (filter graph only), src/renderer/src/components (export dialog section), test/, docs/help
Must-not-touch: export defaults, FFmpeg build, native/
Tests: npm run typecheck; test/burnIn.test.ts (new); export frame compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Burn-in on export for review copies: timecode (project or source), clip/file name, scene name, free text, image/text watermark with position/size/opacity. Off by default; never changes the normal export; an export with burn-in is labelled "Review copy" in the output file name suggestion.

## Checkpoints
1. Audit export graph: drawtext availability in our FFmpeg build (record `ffmpeg -filters` evidence; if drawtext is absent use the existing text-overlay renderer, no build change). Done when the method is chosen and licence-neutral.
2. Settings + filter generation, preview in the program monitor identical to export (frame compare). Done when tests cover timecode at 23.976/29.97 drop-frame and non-integer fps.
3. Export dialog section (Advanced view), help, screenshots.
