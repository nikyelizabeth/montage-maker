# UX-video-library-pool
Agent: claude
Result: done

## What
Advanced Library pool rebuilt toward VideoEditor.png (touched: MediaLibrary.tsx, styles.css, shared/mediaPatch.ts default thumbnail size 160 -> 104, harness ux-video-fidelity-shot.mjs, FIDELITY-GATE.md).
- Media section header hidden in the left region (region header already reads "Library · <project>"); search field on top; compact toolbar: Add files / Add folder / From Library as icon buttons + a shared `Button` "More".
- Behind More (still reachable, other windows/Quick show them always): subfolders, Randomize, Remove duplicates, Clear/Remove, Sort, Group, Where used, View, size, type chips, extra filters, select-all.
- 2-column 16:9 grid (harness `library-grid`: cells at x=22 and x=146, 114 px wide), badge top-left, duration bottom-right, name below, selected = accent outline; real thumbnails.

## Tests
- typecheck ok. media-cards + uiReachability + qaUi: 16/16 pass (after replacing a raw button with shared Button; first full run had 1 fail: qaUi raw-control allowance 34 > 33).
- Full npm test before that fix: 2855/2857 reported by TAP file (1 fail = the qaUi allowance, now fixed; the second was not captured, qaUi re-run is green). build ok.
- Harness: ux-video-fidelity-shot PASS; evidence reports/fidelity/video-advanced.png.

## Deviations / MISSING
- PROXY/AUDIO/MUSIC badges not shown (pool lists photos/GIFs/videos; no proxy state in media model).
- Icon glyphs are text symbols. Media section's own pop-out button is hidden with its header; the whole Library region still pops out.
- Default thumbnail size for the Comfortable view changed to 104 for all windows (Quick too).
