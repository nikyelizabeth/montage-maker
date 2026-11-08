# UX-combined-unified-timeline
Agent: Claude
Result: partial (follow-up 3444e4a-UX-combined-unified-timeline-b.md)

## Done
- `Arrangement.tsx`: toolbar controls extracted to `toolbarControls`; in Combined (`linked`) the "TRACKS / Height / More" row and the second Overview/Follow row are not rendered; the controls (S/M/L, More) render in the bar-ruler header corner. Nothing removed from the Music Studio.
- `styles.css`: `.arr-corner-tools`; Combined music arrangement scrolls; `.arr-scroll` no longer collapses to 0 px beneath the take-lanes panel (found with a DOM diagnostic: arr-scroll h=0 before the fix).
- Result in shot: one toolbar, one overview, SONG SECTIONS chips + bar ruler visible.

## Evidence
- typecheck: clean. `npm test`: 2865 tests, 0 fail. `npm run build`: ok.
- Harness `ux-combined-fidelity-shot.mjs`: 3 PASS. Shot: planning/reports/fidelity/combined-fixture-app.png. (Recomposed combined.png not regenerated: region still partial.)

## Not done
- One ruler (video time ruler still shown), one header style, filmstrip video lanes, taller pane, takes panel placement. See follow-up file.
- planning/app/checks/ux-combined-diag.mjs is an untracked temporary diagnostic (could not delete; safe to remove).
