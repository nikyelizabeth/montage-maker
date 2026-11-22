# IMG-core-d report
Agent: claude
Result: done

## What / why
Finished the IMG-core-c harness checkpoint. The check failed in navigation because of a **real app bug, not the harness**: `workspace.image` and `image.editIn` had handlers in App.tsx but were missing from `APP_COMMAND_IDS` (`src/renderer/src/store/menuItems.ts`), so no handler was ever registered. The Image tab, Ctrl K "Image" and "Edit in Image Studio" silently did nothing. Fixed by listing both ids (task allowed src/ for a real harness-found bug). The harness runs the built bundle, so `npm run build` was needed before the fix showed.

## Changes
- `src/renderer/src/store/menuItems.ts`: add `workspace.image`, `image.editIn` to `APP_COMMAND_IDS`.
- `test/imageStudioCommandBinding.test.ts`: regression test (1/0).
- `planning/app/checks/image-studio-ui.mjs`: real CDP input (mouse on the Home tab / studio pill menu, real clicks on menu items); DIAG lines removed. Output: ALL PASS (Image empty state, Library > More > Edit in Image Studio opens `[data-testid="image-preview"]`, shots mirage + light).
- `planning/app/checks/image-studio-player-ui.mjs` (new): Player Actions shows `editInImageStudio` with flag on, absent with flag off. ALL PASS (6 checks).
- Help: `docs/help/image/image-studio.md` + 3 images in `docs/help/image/images/`; offline help regenerated (195 pages); `docs/MAP.md` regenerated.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 6846, pass 6834, fail 0, cancelled 0.
- `npm run build`: OK. `npm run docs:map:check` was stale before regenerating; map regenerated.

## Deviations / decisions
- **The Library entry is in the selection bar's "More" menu, not the right-click menu** (the right-click menu has Play next / queue / project actions only). Help text and check use More. Codex decision: not adding a right-click entry (out of scope); follow-up idea only.
- Screenshot shows the Image page is essentially unstyled (toolbar stacks full-width, slider spans the page): `image-workspace`/`image-toolbar` have no CSS. Dev-flag shell, no board, so left as is; polish belongs to a later Image task.
- `workspace.live` / `live.*` commands are also absent from `APP_COMMAND_IDS` per grep (Live is lane B's); not touched. Worth a lane B look.
- Untracked `planning/app/shots/image-studio-debug.png` is a leftover debug shot; manager may delete.

## Follow-ups
None required. Optional: Image page CSS; check Live command binding.
