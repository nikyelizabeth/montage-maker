Status: queued
Model: haiku
Id: UX-estimate-chip-combined-shot
Release: 1.6.9
Lane: A
Size: small
Depends: UX-estimate-chip-video-shots
Owns: planning/app/shots/, docs/help/video/, docs/help/video/images/, planning/reports/
Must-not-touch: src/

# Goal
Add the Music Video (Combined) export estimate chip shots to the help page. The old shots say "Combined studio"; the app now says "Music Video studio" (src/renderer/src/components/Header.tsx:342).

## Checkpoints
1. Retake the shots: `planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs` (lane A preferred; `powershell -File` is not allowed in plain agent sessions, so run it through hw.ps1 only). Done when the check prints PASS for "Combined: estimate chip in the studio bar, before Export" and the label in `planning/app/shots/estimate-ai-combined-mirage-1440x900.png` reads "Music Video studio".
2. Copy the three shots with `npm run help:shot -- planning/app/shots/estimate-ai-combined-<theme>-1440x900.png docs/help/video/images/estimate-chip-music-video-<theme>.png` (mirage, light, hc). Add them to docs/help/video/export-estimate-and-assistant.md under the Video section and replace the "stored screenshot still shows the old label" sentence. Done when the page lists those 3 images and each file exists.
3. Commit with subject ending `(Claude)`; write planning/reports/UX-estimate-chip-combined-shot.md; set Status done.

## Manager decisions
- Music Video is the user-facing name (owner 2026-11-08 15:41 PT). Internal id stays "combined".
- If checkpoint 1 cannot run in the session, stop with Result: blocked and name the hw.ps1 command; do not edit the stored shots by hand.
