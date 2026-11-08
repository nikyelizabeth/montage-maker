Task: BX-extract-convert-fix · Result: done

## Cause
The dialog did open, in the right window (main already sends `browser:menu` to the window that hosts the Browser, docked or pop-out). `.modal-backdrop` had no z-index and the Browser's `.browser-page` (`position: relative`, later in the DOM) painted over it, so the user saw only "The page is hidden while a menu or dialog is open." `document.elementFromPoint` at the dialog's centre returned `.browser-page` (pre-fix shot `planning/app/shots/bx-01-convert.png` shows the dimmed page and no dialog; fixed state: `bx-01-dialog-docked.png`). Also, the old dialog only offered MP4 / GIF / sound.

## Changes
- `src/renderer/src/styles.css`: `.modal-backdrop { z-index: 100 }` (below menus 200+, tips 1100); `.media-dialog-backdrop .modal` scrolls and fits small windows (pop-out).
- `src/renderer/src/components/BrowserMediaDialog.tsx`: rewritten as the one format dialog (source item, focused format list, quality, size, audio quality picker, destination, file name, From/To, remembered last choice).
- `PageMedia.tsx`, `BrowserView.tsx`: "Extract & Convert selected" opens the same dialog.
- `src/shared/browserMenu.ts`, `src/main/browser.ts`: event carries `MediaDialogRequest`.
- `src/shared/extract.ts`: new targets, `FORMAT_CHOICES`, `formatsFor`, `choiceUses`, `readMemory`; `parseOptions` and `opFor` extended.
- `src/shared/convert.ts`, `src/main/convert.ts`, `src/main/extract.ts`, `ConvertView.tsx`: new ops `videoToWebm`, `videoToMov`, `imageConvert`; extraction passes quality, size, audio quality, file name.
- `test/extract.test.ts`; `docs/HANDOFF.md`, `docs/CHECKLIST.md`; release-notes line in `planning/queue/0430-99b-prep-1.6.1.md`.

## Commits
f9b6644 Browser: Extract & Convert asks for a format and opens in front

## Checks
- typecheck clean; `npm test` twice: 1327 tests, 1326 pass, 0 fail, 1 skipped; build ok.

## Agent findings
none consulted.

## Deviations / open questions
- Covered-state clearing checked in the app, not by a unit test.
- New ops also appear in the Convert tab's operation list.
- Extract job rows show the pre-conversion file name; the Library item has the converted extension.
- Other right-click items only act or show a note in the hosting window (code reading, not clicked one by one).

## In-app checks
Docked and pop-out dialog visible/front/focused, Esc/Cancel restore the page, video -> MP4 and WebM, photo -> PNG and WebP into the Library with right kinds, remembered choice: all PASS. Shots: `planning/app/shots/bx-01-dialog-docked.png`, `bx-02-after-cancel.png`, `bx-06-video-library.png`, `bx-07-image-started.png`, `bx-11-library-three.png`, `bx-20-popout-dialog.png`, `bx-24-popout-dialog-fit.png`.

## Manual checks needed
Real right-click with the native menu on a real site (docked and pop-out); GIF/MP3/MOV outputs and ranges; protected Library destinations; look at the dialog by eye.
