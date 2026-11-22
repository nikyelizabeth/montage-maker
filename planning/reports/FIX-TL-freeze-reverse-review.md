# FIX-TL-freeze-reverse-review

Agent: Claude
Result: done

## What / why
Fixes H1 and M1 from `planning/reports/UIREVIEW-TL-freeze-reverse.md` (one FIX round).

- **H1 (high):** `drawTimelineRowConformBadges` (TimelineView.tsx) only drew chips for `Conform*` badges, so Freeze / Boomerang / Rev / Ramp / speed badges were painted over by Advanced filmstrips. It now draws every non-empty `speedBadge` as the same opaque readable chip, after thumbnails.
- **M1 (medium):** In ClipInspector Speed group the "Freeze for" + "Freeze frame at playhead" row moved above Reverse / Boomerang (before the long muted note), so they stay reachable together at 1366x768 without scrolling past the boomerang slider.
- Harness `planning/app/checks/tl-boomerang-ui.mjs` extended: asserts Freeze button and Boomerang toggle are both inside the viewport, clicks Freeze, shoots `tl-freeze-advanced-1366x768.png`.

Touched modules: TimelineView.tsx (badge draw only), ClipInspector.tsx (Speed layout only), the harness check. No logic/state change.

## Tests (actual output)
- `npm run typecheck`: clean.
- `npm run build`: ok (harness runs the built app; first run used a stale build and was redone).
- `tl-boomerang-ui.mjs 1366x768`: 11 PASS, `tl-boomerang-ui ok` (incl. "Freeze + Boomerang controls visible together").
- Full `npm test`: `ℹ tests 7020 / pass 7008 / fail 0 / cancelled 0 / skipped 12`.

## In-app checks (Read both images)
- `planning/app/shots/tl-boomerang-on-1366x768.png`: selected clip now shows a `Boomerang` chip. H1 fixed.
- `planning/app/shots/tl-freeze-advanced-1366x768.png`: `Freeze` chip on the frozen clip; Freeze for + Freeze frame at playhead visible in the inspector. M1 fixed.

| Element | Before | After |
|---|---|---|
| Boomerang badge on clip | hidden under filmstrip | opaque chip, readable |
| Freeze badge | hidden | opaque chip, readable |
| Freeze controls vs Boomerang | below fold | both visible at 1366x768 |

## Not done (lows, not cheap / out of scope)
- Light / High contrast freeze shot (chip uses `readableInk` on the clip colour, same as Conform, so contrast is by construction; not shot).
- Reverse still a raw checkbox; Video category underline; protected-profile shot.
- The "First use: Split at the playhead" tip overlays the freeze shot (harness noise, pre-existing).
- The first-use tip in `tl-freeze-advanced` could be dismissed in the harness later.

## Follow-ups
The review-loop cap allows one re-review: `1700b21b-UIREVIEW-TL-freeze-reverse-fix` is placed by the manager (per the review report), so no queue file written by me.
