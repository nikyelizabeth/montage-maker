# UX-hover-scrub-previews-c (finishes UX-hover-scrub-previews-b)
Agent: Claude
Result: done

## Done
- Timeline clip hover: pointing at a video clip (`item.kind === 'video'`, duration >= 1 s, not missing) shows the cached filmstrip frame under the pointer in a 96x54 box beside the existing DOM hover line. Reuses `stripFor` (no new decoder; protected strips already forgotten on lock); follows Preferences > Hover previews (`hoverController().autoplay`). Files: `src/renderer/src/components/TimelineView.tsx` (`placeHover` now takes y, new `placeClipScrub`, `.tl-clip-scrub` element inside the hover host), `src/renderer/src/styles.css` (`.tl-clip-scrub`), pure `clipHoverFrame` in `src/shared/hoverScrub.ts` (source time under the pointer, looping, + strip frame).
- Test: `test/hoverScrub.test.ts` gained the x -> source-time/frame mapping test (6/6 pass).
- Harness check `planning/app/checks/ux-hover-scrub.mjs` (isolated MM_DATA): 4/4 PASS — card `.hover-scrub` background-position changes with pointer x (9.09% -> 90.9%), `.hover-scrub-bar` shown, ArrowRight on the play button steps (16.67% -> 25%), timeline box shown with position changing with x (0% -> 9.09%).
- Screenshots: `planning/app/shots/ux-hover-scrub-card-mirage-1366x768.png`, `-card-light-1366x768.png`, `ux-hover-scrub-timeline-mirage-1366x768.png`; help copy `docs/help/library/images/hover-scrub-timeline.png` (via `npm run help:shot`).
- Help text (`src/shared/helpTopics.ts`) now mentions the timeline hover frame.
- Fixed two `test/ui/qaUi.test.ts` control-scan failures left by the earlier hover-scrub commit: Audio hover snippet is now a `PrefsBooleanRow` (shared switch; stored value still 'on'/'off'), and `scripts/qa-ui/control-allowlist.json` Thumb.tsx 3 -> 4 (the audio snippet ▶ overlay button mirrors the existing `hover-play` overlay button; a shared Button would restyle the card overlay).

## Tests (real output)
- `npm run typecheck`: clean.
- Full suite (dot reporter, same globs as `npm test`): no failures after the fixes above (first run had 1 failure: qaUi control scan, PreferencesDialog 18 vs 17; second: Thumb.tsx 4 vs 3; third: none).
- `npm run build`: ok.

## Not exercised
- Audio snippet in the harness: no audio card on the screen the harness reaches, so the "snippet only with setting on, never while transport plays" check is covered by the unit test (`snippetAllowed`) only, not in-app. The script prints NOT EXERCISED rather than passing.
- Only Mirage + Light shots of the card; timeline shot Mirage only. No other themes reviewed (not a UI-layout change of an existing screen; a tiny pop box using tokens).

## Codex decision
Home recent cards / templates stay unscrubbed per the task's manager decisions.

## Follow-ups
None required. A UI review is not queued: no screen layout changed (one 96x54 hover box).
