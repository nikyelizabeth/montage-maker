Status: queued
Model: haiku
Id: UX-estimate-chip-video-shots
Release: 1.6.9
Lane: A
Size: small
Depends: UX-export-estimate-visible-and-ai-button
Owns: planning/app/checks/ux-estimate-ai-shots.mjs, docs/help/video/export-estimate-and-assistant.md, docs/help/video/images/, planning/reports/
Must-not-touch: src/

# Goal
Add shots of the export estimate chip (Video advanced, Combined) in mirage/light/hc at 1440x900 to the help page.

## Checkpoints
1. Extend planning/app/checks/ux-estimate-ai-shots.mjs with a Video project fixture that has an exportable clip so the chip shows. Done when the check asserts the chip element exists and prints PASS.
2. Copy shots with `npm run help:shot`, add them to the help page, remove the "not yet captured" sentence. Done when the page lists 6 more images that exist.
3. Commit; report planning/reports/UX-estimate-chip-video-shots.md.

## Manager decisions
- Kept as a separate small task; the UI work itself is done and tested in e288113d.
- Music shots stay AI-button-only because the Music fixture has nothing to export.
