# Report: IMG-core

Agent: claude
Result: partial (shell, export, hand-off request, help done; menu entry points, real-sharp test and harness shots moved to 1400a10b)

## Journey status
No creator journey changed: the Image page is dark (`imageStudio` / `MM_FLAG_IMAGE_STUDIO=1`, unpackaged test-hook builds only).

## What
- Flag `devImageStudioFlag` (`src/shared/testHooks.ts`), reported by `flags:get`; hook `useImageStudioFlag`.
- One shared page list: `IMAGE_PAGE` in `pageDestinations.ts` (pill and Home row read it; no second selector), nav entry `image`, command `workspace.image` (need `image-studio`, hidden while dark, not in exposed-commands.json).
- `src/shared/imageStudio.ts` (pure): open/export format lists (PNG/JPEG/WebP; TIFF left out until verified), option cleaning, `checkImageExportTarget` (never the source, matching extension), `requestImageHandoff`, re-exported from `handoff.ts`.
- `src/main/imageStudio.ts`: `openStill` (in-memory JPEG preview via `openImage`) and `exportStill` (new file only, `.part` + rename, refuses existing file, refuses protected sources). IPC `image:studio-pick|open|export` in `index.ts`, all refuse while dark; no `image:*` in `decoy.ts` (default deny).
- Renderer: `ImageWorkspace` (shared Button/Select/Slider/Notice), `imageStudioClient` (IPC outside the view), `imageHandoff` store.
- Help `docs/help/image/image-studio.md`, FLAGS.md row, offline help regenerated, MAP regenerated, snapshot/inventory/command-map fixtures updated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/image-studio.test.ts`: 5 tests, pass 5, fail 0.
- `npm run typecheck`: clean.
- Full `npm test`: tests 6809, pass 6797, fail 0 (first run had 4 fixture/ratchet failures from the new command and a view calling window.api; fixed, rerun green).
- `npm run build`: built OK. `npm run docs:map:check` was stale after my last edit; regenerated with `npm run docs:map`.

## Not done (honest)
- No harness screenshots; help has no images.
- No real-sharp export test (test runner cannot import `images.ts`, which uses a nodeWorker import); export logic is covered only by the pure target/options tests.
- "Edit in Image Studio" has the request/validation and the page consumes it, but no Library/Player/Capture menu item calls it yet.
Follow-up: planning/queue/1400a10b-IMG-core-evidence.md. The UIREVIEW (1400b20) stays in queue-hold until screenshots exist.

## Deviations
Untracked `test/monitorDeviceSoak.test.ts` and many dirty planning/ files were on entry and were not committed.
