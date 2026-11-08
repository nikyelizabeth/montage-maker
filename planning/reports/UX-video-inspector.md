# UX-video-inspector
Agent: claude
Result: partial (follow-up 3444f9a-UX-video-inspector-tabs)

## Done
- InspectorShell: header row with selected clip name (or kind label / "N clips") and PROXY badge (video clip while the preview plays proxies).
- Nothing selected: project summary card (Format, Length, Tracks) replaces the long link list; the links live in a collapsed "Project" disclosure (still reachable); Preferences kept.
- Touched: src/renderer/src/components/InspectorShell.tsx, styles.css (.inspector-title/-name/-summary/-all).
## Evidence
- typecheck ok; uiReachability 4/4; npm test pass 2856 fail 0; build ok.
- Harness ux-video-fidelity-shot.mjs: PASS metrics, library-grid, 3 shots. Side-by-side: planning/reports/fidelity/video-advanced.png (no clip selected).
## MISSING
- Tabs Video/Audio/Colour/Speed, label-left/value-right rows: 3444f9a. Smart assists: no assist built, not shown.
