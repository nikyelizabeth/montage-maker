# UX-browser-shot-page-capture

Agent: Claude
Result: done

## What
- The test page is a native view over the renderer's `.browser-page` box, so the editor capture left it blank.
- `planning/app/checks/ux-browser-fidelity-shot.mjs` now:
  1. takes the editor shot as before (`planning/app/shots/browser-fidelity.png`);
  2. reads the `.browser-page` rect and devicePixelRatio from the renderer;
  3. finds the page's own DevTools target (`http://127.0.0.1:<test port>/...`) in `/json` and calls `Page.captureScreenshot` on it;
  4. saves that capture to `planning/app/shots/browser-fidelity-page.png`;
  5. pastes it into the window shot at the rect (sharp), so `browser-fidelity.png` shows the page in its box.
- No main-process, browser security or native code changed. The harness is the only code change.

## Checkpoints
1. Page capture: done. `browser-fidelity-page.png` shows the six cards and the three images. Harness output: `pageTarget: { found: true, rect: { x: 0, y: 157.19, w: 1140, h: 722.42, dpr: 1 } }`, `media.items: 3`.
2. Recomposed: `npm run fidelity:compose -- planning/app/shots/browser-fidelity.png planning/designs/concept/BrowserV3.png planning/reports/fidelity/browser.png` wrote `planning/reports/fidelity/browser.png (2896x900)`. App half (left) shows the page cards and images; board on the right. SIGNOFF.md has a new line (2026-11-08 05:10, Browser, PASS (page)).
3. Checks:
   - `npm run typecheck`: clean (no output after the tsc line).
   - `npm test`: `ℹ tests 2874`, `ℹ pass 2873`, `ℹ fail 0`, `ℹ skipped 1`.
   - `npm run build`: `✓ built in 569ms` for the renderer, exit clean. Two INEFFECTIVE_DYNAMIC_IMPORT warnings are pre-existing.

## Deviations
- The compose command from the task was used verbatim. `scripts/compose-fidelity.mjs` puts its first argument on the left, so the app shot is on the left as the task says. The script's own comment says "board (left)", which is the opposite; the comment is stale. Not changed here.
- `planning/reports/fidelity/SIGNOFF.md` already had uncommitted lines from other sessions when this task started. I appended my line but did NOT commit that file, to avoid committing their lines. Needs a commit by whoever owns those lines.

## Follow-ups
- None required for this task. The "Downloads/Captures tabs" gap noted in SIGNOFF (no backing feature) is out of scope.
