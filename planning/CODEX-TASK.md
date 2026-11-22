## STATE (updated 2026-11-21 by Claude)
Last commit: (see git log) IMG-core-c cp1 Player entry
Done: cp1 (Player "Edit in Image Studio" in the Actions menu, flag-gated; Capture records video/audio only so it has no still result, no entry added)
Next action: continue in planning/queue/1400a10d-IMG-core-d.md (fix harness navigation in image-studio-ui.mjs, shots, help, offline help).
Failing: planning/app/checks/image-studio-ui.mjs (home-tab / Ctrl K synthetic clicks do not navigate)
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-core-c
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: IMG-core-b
Owns: Player/Capture "Edit in Image Studio" entry points, docs/help/image/*, help screenshots, planning/app/checks/image-studio*.mjs
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-studio*.test.ts; full npm test + build before final
Patent: none

# Goal
Finish IMG-core-b: Player and Capture entry points and the harness screenshots.

# Checkpoints
1. Player and Capture result: add "Edit in Image Studio" for still files, flag-gated like the Library item (`useImageStudioFlag`, `requestEditInImageStudio`, then `getBinding('image.editIn')?.run()`). Done when it is hidden with the flag off and a unit test or harness check shows it with the flag on.
2. Harness check `planning/app/checks/image-studio-ui.mjs` with `MM_FLAG_IMAGE_STUDIO=1` (`startFresh`, `makeLibrary`, Library right-click > Edit in Image Studio): Image page empty state, opened picture, in 2 themes; the native save dialog cannot be driven, so skip the saved notice unless a test hook exists. Copy shots with `npm run help:shot` to `docs/help/image/images/`, reference them from `image-studio.md`, regenerate offline help.

# Manager decisions
- Export drops all metadata; slim shell only; no layers.
