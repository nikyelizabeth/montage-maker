# UX-browser-shot-and-panel

Agent: Claude (Haiku 5.5)
Result: partial
Follow-up: planning/queue/3444f9c-UX-browser-shot-page-capture.md (checkpoint 1 remainder: page pixels in the shot)

## What changed
- Checkpoint 1 (harness): `planning/app/checks/ux-browser-fidelity-shot.mjs` serves three inline SVG images from `/media/` and the test page embeds them (`planning/app/checks/assets/browser-fid-page.html`). The harness opens the Media side panel and reads the list. Last run: `items: 3`. Page pixels still do NOT appear in the shot (see Not done).
- Checkpoint 2 (side panel), `src/renderer/src/components/PageMedia.tsx` and `src/renderer/src/styles.css`:
  - The DRM/rights paragraph and the "play a video / scan again" explanation moved behind the shared `InfoTip` ("About Media on this page"). The explanation is no longer a visible paragraph.
  - "No media found yet. Play a video or scroll the page, then scan again." is now "No media found yet."
  - Rows: thumbnail, name, type/size (`describeMedia`), a per-row **Download** button (shared `Button`, sends that one item through the same notice and options path as "Download selected"), and Open. The raw URL line is removed (the full URL is in the name's tooltip).
  - "Where the files go" stays collapsed (unchanged).
  - Decision: used the shared `InfoTip` ("i" button) instead of a "?" button, because it is the shared popover component already in the library. Recorded as a deviation.
  - Decision: per-row Download added because the checkpoint asked for it. Keeps "Download selected" unchanged.
  - Removed the now-unused `shortUrl` helper.
- Checkpoint 3: `planning/reports/fidelity/browser.png` recomposed (app left 1440x900 shot, BrowserV3 right).

## Tests (verbatim)
- `npm run typecheck`: `tsc --noEmit` completed with no errors (after the final TSX edit).
- First full run: `not ok 2729 - controls: ... src/renderer/src/components/PageMedia.tsx: 15 raw controls, allowed 14`. Fixed by using the shared `Button` for the Download control.
- Final full run (`node --import ./test/ts-hooks.mjs --test ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts`):
  - `# tests 2873`, `# pass 2872`, `# fail 0`, `# cancelled 0`, `# skipped 1`
- `npm run build`: completed (`✓ built in 566ms` for renderer).

## Not done
- Page area blank in `planning/app/shots/browser-fidelity.png`. The harness screenshot captures only the renderer; the test page is a native view outside it. Needs a harness-only capture of the page view. Queued as 3444f9c.
- Harness-only evidence: the shot shows the panel (compact rows, info button, Download/Open), but not the page.
- Manual verification on other platforms/hardware: not run (Windows dev build only).

## Files touched
- src/renderer/src/components/PageMedia.tsx
- src/renderer/src/styles.css
- planning/app/checks/ux-browser-fidelity-shot.mjs
- planning/app/checks/assets/browser-fid-page.html
- planning/app/shots/browser-fidelity.png (new screenshot, `git add -f`)
- planning/reports/fidelity/browser.png (recomposed)
- planning/CODEX-TASK.md (STATE, Status: done)
- planning/queue/3444f9c-UX-browser-shot-page-capture.md (follow-up)
