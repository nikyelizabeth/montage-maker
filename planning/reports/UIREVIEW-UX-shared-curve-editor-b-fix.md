# UIREVIEW-UX-shared-curve-editor-b-fix

Agent: claude-opus
Date: 2026-11-12
Result: done
Verdict: **PASS** (0 high, 0 medium; 5 low left, parked in queue-hold/3554eb1c-POLISH-UX-shared-curve-editor-b.md)

Journey status: Music Studio automation editing and Video Studio keyframe editing: no stage regressed; the clipped-point and stray-selection defects from the first review are gone.

Independent re-review of fix commit b96367e1 (FIX-UX-shared-curve-editor-b-review) against planning/reports/UIREVIEW-UX-shared-curve-editor-b.md. There is no board. The reference is the existing keyframe-lane look (manager decision) plus first-review items #1–#3 (medium) and the cheap low items folded into the fix. I did not change any product code.

## Checkpoint 1: shots read (all by me, image by image)
| Shot | Whole diamonds: pan +1, pan −1/t0, volume t0 | Blue text selection in headers | Selected point visible |
|------|----|----|----|
| ux-curve-lane-music-mirage-1440x900.png | yes (pan +1 at x≈216 y≈443, pan −1 at x≈182 y≈469, volume t0 at x≈182 y≈358) | none | yes, white fill + outline |
| ux-curve-lane-music-studio-1440x900.png | yes | none | yes |
| ux-curve-lane-music-hardware-1440x900.png | yes | none | yes |
| ux-curve-lane-music-light-1440x900.png | yes | none | yes, dark fill |
| ux-curve-lane-music-gray-1440x900.png | yes | none | yes |
| ux-curve-lane-music-pink-1440x900.png | yes | none | yes |
| ux-curve-lane-music-hc-1440x900.png | yes | none | yes |
| ux-curve-lane-music-mirage-1366x768.png | yes (same positions; mixer narrower, lane still full width) | none | yes |
| ux-curve-lane-video-{mirage,studio,hardware,light,gray,pink,hc}-1440x900.png (7) | 3 keyframes whole in the short Volume row (x≈362/612/783) | none | 3 selected: white fill (dark in light), readable in every theme |

ux-curve-lane-results.json: 24/24 pass. It includes "every music diamond is whole inside its lane" (7), the time-0 volume drag (0 → 1.25 s), the pan +1 drag, unit tooltips ("-12.0 dB", "L 100%", "R 100%", "C"), the lane tooltip "Double-click to add a point", and empty text selection at 1440x900 and 1366x768.

## Checkpoint 2: time-0 decision
At time 0 only the diamond glyph is nudged inward. The curve, the time mapping, drag and box select keep the exact time, and the sticky header covers any overflow on the left. In the shots the bar-1 tick sits at x≈177 and the t0 diamonds are centred at x≈182, with the ruler label "1" at x≈182. The diamond reads as "at the start of bar 1": it overlaps the tick and does not sit visibly inside bar 1. The tooltip gives the exact "at 0.00 s", and dragging uses the true time, so position does not drift. **Accepted.** The offset (about 5 px) is smaller than one grid snap at any normal zoom. Padding the whole arrangement would shift the ruler, playhead and drag math, which is a bigger risk than a few-pixel glyph nudge. One edge case is left: a point at 0 < t < ~0.03 s (at this zoom) is drawn on top of the t0 point. That is an inherent glyph-overlap case, not caused by the nudge. Low, parked.

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---------|----------|-----|------------|----------|
| 1 | Pan +1 / −1 diamonds (first review #1) | Whole, grabbable | Whole and inside the lane in all 7 themes and at 1366x768; drag works | none | fixed |
| 2 | Time-0 diamonds (first review #2) | Whole | Whole; glyph sits on the bar-1 tick; t0 drag works | none (see cp2) | fixed |
| 3 | Stray text selection (first review #3) | None | No blue selection in any of the 8 music shots; selection string empty | none | fixed |
| 4 | Music selected state (first review #5) | Clearly visible | Selected pan point is whole, white/dark fill with outline. In the evidence shot it sits exactly under the playhead (1.00 s), so the playhead line crosses it. It is still clearly readable | evidence composition only | low |
| 5 | Lane tooltip / unit tooltips (first review usability) | Tooltip, not hint line | "Double-click to add a point" on music lanes only; diamond tooltips carry dB / L-R units; no on-screen hint line | none | fixed |
| 6 | Studio/hardware skins (first review #7) | Distinct or explained | Computed colours differ only slightly (bg 15/16/11, header 23/22/20); line and diamonds use the same accent. The skin applies, and the shared surfaces are near-identical by design | explained | ok (note) |
| 7 | Line colour: video grey, music accent (first review #4) | Same look, or track colour | unchanged | look-alike lanes with different line colour; neither uses the track colour | low (out of fix scope; parked) |
| 8 | Volume curve vertical resolution (first review #6) | Shape readable | −12 → 0 → −6 → −18 dB still spans ~8 px at M height (now a 40 px lane minus 2×7 px inset, so slightly flatter) | unchanged; inset makes it marginally flatter | low (parked) |
| 9 | Lane header asymmetry (first review #8) | Name + context | Video lane has "3 keyframes, 3 selected" + Auto-key header; music lanes only "Volume"/"Pan" | unchanged | low (parked) |

## Usability table (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| Topic | Finding | Severity |
|-------|---------|----------|
| Duplicate controls | None: one CurveLane, one context menu (both menus identical apart from count-aware labels), one clipboard | ok |
| Look-alike controls, different behaviour | Same diamond and gestures in both studios. The video keyframe lane has no lane tooltip because it does not support double-click add. That is correct and honest, but the gesture is asymmetric between the two lanes (a user who learned double-click in Music will find it does nothing in Video) | low (parked) |
| Labels/tooltips | Lane tooltip and unit tooltips are clear. Pan reads L at the bottom and R at the top; the tooltip removes any doubt | ok |
| Small window 1366x768 | Arrangement keeps full lane width; diamonds whole; no selection; mixer narrows correctly | ok |
| Keyboard/focus | Unchanged from the first review (focusable lane, Delete/Ctrl+A/C/V, diamonds are buttons with aria). Focus ring still not shown in any shot | low (evidence gap, parked) |
| Hint lines | None on screen; tooltips only (owner 2026-11-08 rule respected) | ok |

## Review-loop cap
This is the second review of this screen. No fix task was queued. All open low items (#4 evidence composition, #7, #8, #9, the double-click asymmetry, the focus-ring evidence, the near-t0 overlap) went to ONE file: `planning/queue-hold/3554eb1c-POLISH-UX-shared-curve-editor-b.md`.

## Tests
None run; this is a review-only task (no product code changed). The evidence is the builder's harness output, `planning/app/shots/ux-curve-lane-results.json` (24 entries, all `"pass": true`), and the 15 shots listed above, all read by me.

## Follow-ups
- queue-hold/3554eb1c-POLISH-UX-shared-curve-editor-b.md (visual polish; manager re-queues if wanted).
- Manager: SIGNOFF for the shared curve lane (reports/fidelity/SIGNOFF.md is manager-only).
