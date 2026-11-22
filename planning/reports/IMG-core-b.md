# IMG-core-b report
Agent: claude
Result: partial

Done:
- cp1: command `image.editIn` ("Edit in Image Studio", needs `unlocked` + `image-studio`), bound in App.tsx (opens the Image page), Library context-menu item for a single picture (flag-gated, calls `requestEditInImageStudio`, shows rejection through `onNotice`). Visibility test added to test/image-studio.test.ts; shortcut snapshot, UI inventory and command-map doc updated.
- cp2: `exportStill`/`openStill` in src/main/imageStudio.ts take an injectable opener (default loads images.ts lazily). New test/image-studio-export.test.ts: PNG/JPEG/WebP exports, source bytes unchanged, second export refused, no `.part` left, protected and non-picture sources refused.
- Help line added to docs/help/image/image-studio.md (offline help not regenerated).

Tests: typecheck clean. image-studio, image-studio-export, pageDestinations, shortcutSnapshot, commands: all pass. Full `npm test`: 6812 tests, 1 fail (command map doc missing `image.editIn`), fixed, commands.test.ts then 29/29. Full suite not re-run after that fix; `npm run build` not run (partial).

Not done (to planning/queue/1400a10c-IMG-core-c.md): Player and Capture entry points (no per-file action menu found there), harness check and screenshots (cp3), offline help regeneration, MAP check.
