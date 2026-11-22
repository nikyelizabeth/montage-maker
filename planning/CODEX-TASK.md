## STATE (updated 2026-11-21 by claude)
Last commit: see git log (IMG-core-b cp1-2)
Done: cp1 (image.editIn command + Library menu item), cp2 (real-sharp export test)
Next action: Player/Capture entry points and cp3 harness shots are in planning/queue/1400a10c-IMG-core-c.md
Failing: none (npm test 6812; the one failure, command map doc, was fixed and commands.test.ts passes 29/29)
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-core-b
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: IMG-core
Owns: Image Studio entry points (Library/Player/Capture "Edit in Image Studio" menu items + command), docs/help/image/*, help screenshots, test/image-studio*.test.ts, planning/app/checks/image-studio*.mjs
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; docs/automation/exposed-commands.json; decoy allowlists
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-studio*.test.ts; full npm test + build before final
Patent: none

# Goal
Finish what IMG-core left: real entry points for the existing hand-off (`requestEditInImageStudio` in `src/renderer/src/store/imageHandoff.ts`), a real-sharp export test, and harness screenshots.

# Checkpoints
1. Register `image.editIn` (needs `unlocked`, `image-studio`; hidden while dark) and add it to the Library asset context menu, Player and Capture result for still files; it calls `requestEditInImageStudio` then opens the Image page. Done when a unit test shows the command hidden with the flag off and visible with it on, and the inventory/shortcut snapshot tests are updated.
2. Real export test: an isolated test (temp dir, tiny generated PNG) that exports to JPEG/WebP/PNG through `exportStill`, proves the source bytes are unchanged, a second export to the same name is refused, and a protected path is refused. If `src/main/images.ts` cannot be imported by the test runner (nodeWorker import), inject the opener into `exportStill`. Done when the test output is quoted.
3. Harness check on desktops 2/3/4 with `MM_FLAG_IMAGE_STUDIO=1` (via `planning/hw.ps1 check`): Image page empty state, opened picture, saved notice, in 2 themes; copy shots to `docs/help/image/images/` with `npm run help:shot`; reference them from `docs/help/image/image-studio.md`; regenerate offline help.

# Manager decisions
- Export drops all metadata (sharp default); the opt-in metadata choice stays IMG-metadata-privacy.
- Slim shell only; no layers.
