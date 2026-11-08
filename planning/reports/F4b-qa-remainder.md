Task: F4b-qa-remainder · Result: done (no blocker found; two real problems fixed, items 4 and 6 have notes below)

## Changes
- `src/shared/testHooks.ts` (new): `testHooksOn(env, isPackaged)` = unpackaged AND `MM_TEST_HOOKS=1` AND `MONTAGE_USER_DATA` set.
- `src/main/browser.ts`: `browser:do` action `testMenu` runs the real `chooseMenu` with a synthetic click target (gated by `testHooksOn`).
- `src/main/extract.ts`: the local-address download allow-list now uses `testHooksOn` (was `MONTAGE_USER_DATA` + `MONTAGE_TEST_ALLOW_PRIVATE=1`; that old variable no longer does anything).
- `src/shared/montage/renderDefaults.ts` (new), `store/project.ts`, `App.tsx`: fix, see Deviations 1.
- `test/testHooks.test.ts` (2 tests: packaged build ignores the hooks; each condition is required), `test/renderDefaults.test.ts` (3 tests).
- `planning/app/start.ps1`: new `-Hooks` switch. `planning/app/checks/f4b-*` (check scripts, `f4b-server.mjs` test page server on 127.0.0.1:9355). planning/ is gitignored.

## Commits
- deb870c QA: pre-1.6.0 fixes (2)

## Checks
- `npm run typecheck`: clean. New tests 5/5.
- `npm test` twice: 1314 tests, 1313 pass, 0 fail, 1 skipped, both runs. No stall, no TS error. `npm run build`: ok.

## Deviations / open questions
1. **Real bug fixed:** a project's render settings become the defaults for the next new project (App.tsx effect), including a background rule that names project media. After opening a project with a protected-media background, "New project" started with that rule pointing at a file the project does not have, and the settings file kept the media id. Now `renderDefaults()` drops a media-based background rule from both the new-project defaults and the saved defaults (colours and other effects stay). Unit-tested; not re-checked in the app after the fix (the build is current, the instance is stopped).
2. **Add panel undo is not a bug.** F4's script looked for a `button[title^="Undo"]`; Advanced mode has no such button in the header. Ctrl+Z reverts "Add panel" in one step (5 to 4 panels, project panels 5 to 4, layout 5 to 4), and each earlier step (opacity, rename, overlay, text) undoes one at a time.
3. The old `MONTAGE_TEST_ALLOW_PRIVATE` switch is replaced by `-Hooks` / `MM_TEST_HOOKS=1`; HANDOFF line 474 still names the old variable (not edited, task did not ask for doc changes).
4. Item 4: the export frame differs from the preview by mean 5.7/255 over the background-only bars at layer opacity 75 % (F5b measured 3.56 at 45 %, same script threshold 3). At the sample pixel preview (255,64,64) vs export (255,81,59): only G/B differ, red is identical. Same pattern F5b attributed to h264 4:2:0 chroma on saturated red, and the difference grows with opacity. I treat it as not a layer or opacity error but did not prove it with a raw-frame test.
5. Item 6: the local assistant model is not installed here (not downloaded, as asked). The cloud "Send" opens a native consent dialog that scripts cannot click.
6. Item 1 "long scroll": covered only by a 13-tile strip (all 13 pictures loaded); no separate long-scroll run.
7. Download paths: item 5 downloads went to a temp folder (`%TEMP%\mm-c\f4b-dl`, set in the isolated settings), not the real Downloads.
8. Clipboard contents after "Copy link address" were not read (a Bash call for it was refused); the action returned ok.

## In-app checks (fresh isolated instance, `start.ps1 -Fresh -Hooks`; screenshots in planning/app/shots/)
1. Storyboard, 9 scenes (scene length 1.2 s, 1 panel):
   - tiles + pictures load, all 9 in 2 s: PASS `f4b-16-sb.png`
   - edit one scene (media 3 filter to Sepia): only tile 3 changed, the other 8 identical: PASS `f4b-17-edit-one.png`
   - Preview paused: during a capture burst the playhead jumps to the scene (9) for about 26 ms and back to 3; the preview canvas hash never changed (no visible flicker): PASS `f4b-18-flicker.png`
   - click a tile at 400 ms into a capture burst: playhead 8.4 stays 8.4 after the capture seeks restore: PASS `f4b-21-click-burst.png`
   - lock with a protected background rule (13 tiles loaded): after the lock 0 pictures, still 0 after 7 s, no data: URLs: PASS `f4b-30-lock-clears.png`
2. GIFs: Library import of downloaded still / animated GIF = PHOTO / GIF; zero-delay in a project: preview shows still, animated and zero-delay parts (`f4b-32-preview.png`); export of still + animated + zero-delay GIF finished, 3.6 s, 108 frames, decodes end to end with no ffmpeg error, frames from all three parts look right: PASS `f4b-33-export.png`, `f4b-34-still.png`, `f4b-34-animated.png`, `f4b-34-zero.png`
3. Panels (2x2 project): Preview right-click menu with groups: PASS `f4b-41-menu-preview.png`; Add > Text, Add > Overlay > Hearts, Look 50 %, Rename ("Panel 2 - Interviews"): PASS `f4b-42-actions.png`; Add > Filter / effect opens Effects at Panel scope: PASS `f4b-56-filter.png`; 5th panel everywhere (Preview, Timeline "Panels (5)", Panels chip P5, "P5 has no media" note, layout 5): PASS `f4b-48-add-and-rows.png`, `f4b-50-tl-bottom.png`; Timeline row right-click on Panel 5, delete with confirm, undo, undo the add: PASS `f4b-51-tl-panel5.png`; selection handles (8), corner drag (real mouse) readout 534 × 300 and layout becomes custom, Ctrl+Z back to auto-grid: PASS `f4b-52-select.png`, `f4b-53-resize-hold.png`, `f4b-55-undo-resize.png`
4. Stacked background opacity (video + red 40 % then 75 %), Preview vs 3 s export frame: see Deviations 4. `f4b-61-f5-add.png`, `f4b-62-f5-opacity.png`, `f4b-63-f5-export.png`
5. Browser right-click actions through the new test hook (test page with link, still GIF, animated GIF, mp4): open link in new tab (tab appeared), set link as home page (home = /next), bookmark link to bar and list only (flags true / false): PASS `f4b-02-link.png`; Download on still GIF, animated GIF and mp4: 3 finished Jobs entries (116 KB, 9.2 KB, 298 KB): PASS `f4b-06-jobs.png`; Download to Library (dialog, Start) added 3 Library items, kinds VIDEO, GIF, PHOTO: PASS `f4b-10-to-library.png`, `f4b-11-library-list.png`. Copy link address: action ok, clipboard not read (Deviations 8). The new unit test shows a packaged build ignores both hooks.
6. Assistant and cloud settings: Preferences "Online assistant (optional)" opens (off by default): PASS `f4b-70-cloud-settings.png`; key saved and switched on against the loopback dummy endpoint, state text updates: PASS `f4b-72-cloud-key.png`; Assistant panel opens, "Ask online" toggle appears, input enabled; with no local model the panel says the model is not installed with a Download button: PASS `f4b-73-assistant-online.png`, `f4b-71-assistant-panel.png`

## Manual checks needed
- The real native right-click menu in the Browser (items appear, click feel) on a link, an image and a video, and that no menu shows while the Browser is locked.
- Clipboard content after Copy link address.
- Send an online question: the native consent dialog and the dummy/real provider answer (not scriptable). Local model answer once the model is downloaded.
- Eye check of the 75 % red layer export vs preview if the chroma difference in Deviations 4 matters.
