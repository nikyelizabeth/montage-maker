Task: QF-qa-followups · Result: done

Changes:
- `src/shared/sceneCapture.ts`: `sceneCaptureKey` memoised per scene object (WeakMap; recomputed only when the scene or render/panels/fx/stretchFill/layers/texts/fonts/media/layerMedia objects change); `sceneKeyComputations()` test hook.
- `src/renderer/src/preview/sceneShots.ts`, `components/SceneShot.tsx`: `pump` takes on-screen scenes first (`setSceneShotVisible`, IntersectionObserver on the picture's parent).
- `src/shared/stillGif.ts`: `-pattern_type none` for `.gif` input; `asStillImageItem`.
- `src/main/scan.ts`, `index.ts`, `preload/index.ts`, `App.tsx`: `findStillGifs` (IPC `media:findStillGifs`, answers from the metadata cache) used by `checkMissing` when a project opens; saved 'gif' items that are 1 frame become images.
- `src/main/ai/chatStore.ts`: plain chat file + encryption on = re-seal with the data key, read back and compare, then replace (never deleted); encrypted file + encryption off (key held) = same in reverse; locked = untouched (read throws).
- `src/shared/browser.ts`, `src/main/browser.ts`: `bookmarkOutcome`/`bookmarkMessage`; menu says "Already bookmarked.", "Bookmark limit reached…", "That address cannot be bookmarked.", or the real success text.
- `src/main/bgSegments.ts`: `FF_BLEND` exported. `src/shared/montage/blendOps.ts` (new): `COMPOSITE` moved here (compositor re-exports it) so tests can import it without a DOM.
- Tests: `sceneCapture` (200-scene perf/memo), `stillGif` (item conversion, `%`/`[` filename decodes), `assistantChats` (migrate on/off, locked untouched), `browserMenu` (outcomes), `bgSegments` (+7: planStack, stackJob, order layers→joins→comp, COMPOSITE/FF_BLEND and alpha8/shownAlpha parity, old and hand-edited rules through `normalizeProject`), `previewAddPanel` (+3: 16 panels, locked card scene, rect outside canvas).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: QF entry.

Commits: bb09f1d QA follow-ups: scene picture cost, still GIF migration, chat encryption migration, bookmark messages, tests

Checks: typecheck clean. `npm test` twice: 1306 tests, 1305 pass, 0 fail, 1 skipped (both runs). `npm run build` OK.

Agent findings: none consulted.

Deviations / open questions:
- Item 3: project items carry no `frames`, so the open-time conversion goes through the main-process metadata (`findStillGifs`) rather than a pure normalise step; the unit test covers the decision (probe frames → item conversion) with real GIFs, not the IPC itself (`scan.ts` can't load in the test runner: it imports sharp).
- Item 4: an unparseable plain chat file while encryption is on now throws instead of being silently deleted (never lose work); the chats stay unavailable until resolved.
- Item 6: the rect partly outside the canvas is refused by the plan (all three cases); the Preview gesture already clamps, test covers both. The tests for `planStack`/`stackJob` were added to the existing `test/bgSegments.test.ts`.

In-app checks: none run (unit-level changes; visible-first order and still-GIF conversion not exercised in the app).

Manual checks needed:
- Open a project saved before the still-GIF change that has a one-frame GIF: it should show as a picture (no animated badge) after open.
- Storyboard with many scenes: the scenes on screen get their pictures first when scrolling.
- Right-click → Bookmark twice on the same page in the Browser: second says "Already bookmarked."
