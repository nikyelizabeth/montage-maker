# UX-home-visual-density
Agent: claude
Result: partial (Jobs % bar missing; follow-up 3444f9a-UX-home-jobs-progress.md)

## What
Touched: HubView.tsx, styles.css (Home block), src/shared/startup.ts (Combined tile command).
- Recent grid: auto-fill minmax(200px,1fr), 4 per row at 1440, thumbnail 110 px, kind chip bottom-left (Video = blue `--track-5`; only Video projects exist today), star top-right.
- Create row: Combined card was hidden because its tile command `file.newCombined` is not in the command registry. Decision: the tile now runs the existing `studio.combined` (opens Combined Studio); a real "new combined project" flow is not built. Cards ~100 px tall, accent top border, Open project last.
- Greeting Space Grotesk 600 28 px; clock is a compact pill (small-caps date + Share Tech Mono time, accent).
- Sidebar 300 px, 16 px gaps, 24 px page padding, 10 px caps labels with drag-handle glyph; Jobs lists up to 3 active jobs (name + status) or "No background jobs".

## Checklist (Home vs HomeV2)
- Recent grid 4 cols, 110 px thumbs: PASS
- Kind badge + star: PASS (Music/Combined/Image/Live/Document colours MISSING: project kind is not stored in recents; 3444f)
- Create: Music, Combined, Video, Open: PASS
- Create cards Live, Image, Document: MISSING 3444f
- Greeting + clock chip: PASS
- Sidebar panel style/width: PASS
- Jobs progress rows with % and bar: MISSING 3444f9a (no uniform per-job percent in Job types)
- Continue card preview, Templates thumbnails, Customize bar, search dropdown: not in this task's scope

## Evidence
- npm run typecheck: ok. Targeted tests startup/hubRecentActions/uiReachability: 19/19 pass.
- npm test: tests 2839, pass 2838, fail 0. npm run build: ok.
- ux-home-fidelity-shot: all PASS (cards 8, blank 0). Side-by-side: planning/reports/fidelity/home.png.
