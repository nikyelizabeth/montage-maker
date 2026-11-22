# IMG-core-c report
Agent: claude
Result: partial

## Done
- cp1: `MediaPlayer.tsx` Actions menu gets "Edit in Image Studio" (`data-action="editInImageStudio"`): shown only with `useImageStudioFlag()` on, for `kind === 'image'`, not in the detached window (its renderer has no Image page), disabled for protected paths; runs `requestEditInImageStudio(item.path)` then `getBinding('image.editIn')?.run()`, a rejection goes to the player note. Hook is called before the component's early return (rules of hooks).
- Capture: records video/audio only, there is no still result, so no entry was added (decision recorded in the follow-up).
- Test added to test/image-studio.test.ts (structure of the Player entry). Output: `node --import ./test/ts-hooks.mjs --test test/image-studio.test.ts` -> tests 7, pass 7, fail 0. `npm run typecheck` clean. `npm run build` succeeded.
- Commit 16f6a4bbc. Note: that commit also contains `test/monitorDeviceSoak.test.ts`, which was already staged (not by me) before I started.

## Not done
- cp2 harness: `planning/app/checks/image-studio-ui.mjs` written but FAILS (2 FAIL): clicks on home tabs and on Command Search rows (synthetic events) do not run commands, so the Image page and Library are never reached; the Library menu check ran against Home cards. Flags verified on (`imageStudio:true`). Details and fix plan in planning/queue/1400a10d-IMG-core-d.md. No shots, help images or offline help regenerated; full `npm test` not run.

## Follow-up
planning/queue/1400a10d-IMG-core-d.md
