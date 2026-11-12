# UIREVIEW-UX-shared-curve-editor-b

Agent: claude-opus (independent reviewer; did not build this screen)
Date: 2026-11-12
Screen: shared curve lane — (a) Video Studio keyframe lane under the Timeline, (b) Music Studio arrangement automation lanes (Audio 1 Volume, Audio 2 Pan).
Reference: no board; judged against the existing keyframe-lane look (manager decision "keep the lane's existing look") and consistency between (a) and (b).

## Verdict: FAIL (2 medium, no high)

Behaviour is solid and shared (same component, same menu, same keys). Two visible defects in the Music Studio lanes need one fix round: diamonds clipped at the lane edges, and a stray text selection ("Audio" highlighted in the Audio 2 header) left behind after lane gestures in every theme.

## Evidence read

All 14 shots were opened and inspected by me (Read on each PNG):
`planning/app/shots/ux-curve-lane-video-{mirage,studio,hardware,light,gray,pink,hc}-1440x900.png` and `ux-curve-lane-music-{...}-1440x900.png`.
Check results `planning/app/shots/ux-curve-lane-results.json`: 16/16 pass (drag, box select, easing menu, double-click add, Ctrl+C note, Delete, undo, Hold easing keeps position).
Code read to confirm keyboard support: `src/renderer/src/components/curve/CurveLane.tsx:215-293` (lane `tabIndex=0`, Delete/Backspace, Ctrl+C, Ctrl+V, Ctrl+A; diamonds are buttons, Enter/Space seeks).
Check script read: `planning/app/checks/ux-curve-lane.mjs:95-161` (shots are taken after the Hold change is undone, so the linear pan curve in the shots is expected).

## Difference table

| # | Element | Expected | App | Difference | Severity |
|---|---------|----------|-----|------------|----------|
| 1 | Pan lane points at the value limits (+1 at 1 s, −1 at 0 s) | Whole diamond visible and grabbable, like every other point | Diamond at pan +1 drawn cut off at the lane's top edge (reads as a down-triangle, x≈216 y≈440); point at pan −1 / time 0 is only a sliver at the bottom-left corner (x≈178 y≈471). All 7 themes | Points at min/max value are clipped vertically; half their hit area is outside the lane | medium |
| 2 | Point at time 0 (Volume lane, Pan lane) | Whole diamond visible | Left half cut by the lane's left edge (x≈178, volume y≈357) in all themes | Same clipping horizontally (the "half-clipped first diamond" the task asks about) | medium (grouped with #1, same fix) |
| 3 | Track header text after lane gestures | No text selected | "Audio" in the Audio 2 header is highlighted with a blue text selection in all 7 music shots | Stray browser text selection after the double-click / right-click gestures in the lane area (the lane's `onDoubleClick` does not stop the default word selection) | medium |
| 4 | Curve line colour | Same look in both lanes (manager: keep existing look) | Video lane: neutral grey line; Music lanes: accent pink line, pink diamonds | Look-alike lane with a different line colour. Acceptable as a context difference, but neither uses the track colour (Audio 1 blue, Audio 2 orange) | low |
| 5 | Selected diamond | Clearly visible selected state | Video: 3 selected diamonds white (dark in light theme) with a clear outline in all themes; Music: the only selected point is the clipped pan point, so the selected state is barely evidenced | Evidence gap for the music selected state (masked by #1) | low |
| 6 | Volume curve vertical resolution | Shape readable | −12 dB → 0 dB → −6 dB → −18 dB spans only ~8 px in a ~40 px lane | Curve shape hard to read at M height (range mapping, not a defect) | low |
| 7 | Theme coverage | 7 distinct themes | gray, pink, light, hc visibly differ; studio and hardware shots are indistinguishable from mirage in both studios | Either these skins really share these surfaces or the skin did not change; script sets `data-skin` correctly. Not a lane defect | low (evidence note) |
| 8 | Lane label | Name + context | "Volume" / "Pan" only, no unit or current value; the video lane has a header row ("3 keyframes, 3 selected", Auto-key), the music lanes have none | Minor asymmetry | low |

All-themes gate: diamonds, lines and the video selected state are readable in every theme including hc and light; no invisible or unreadable lane element. Fails only through #1–#3, which appear identically in all themes.

## Usability table

| Topic | Finding | Severity |
|-------|---------|----------|
| Duplicate controls | None. One component (CurveLane) serves both lanes; one context menu; clipboard shared. | ok |
| Look-alike controls, different behaviour | Same diamond, same behaviour in both lanes: select, drag, box select, Delete, Ctrl+C/V, Ctrl+A, right-click easing menu (both menus in results.json list Linear/Ease in/Ease out/Ease in-out/Hold/Custom curve…/Copy/Paste at playhead/Delete). Labels adapt ("Copy 3 keyframes" vs "Copy point"). Only the line colour differs (#4). | ok / low |
| Double-click to add (arrangement) | Only discoverable via the lane-label tooltip and help page. The diamond tooltip says "Drag to move, right-click for easing and delete" but nothing on the empty lane says double-click adds. Recommend a `title` on the lane track ("Double-click to add a point") — a tooltip, not a hint line (owner rule 2026-11-08). | low (folded into the fix task, cheap) |
| Half-clipped first diamond | See #1/#2: hard to grab, and the clipped shape reads as a different glyph. | medium |
| Small window | No shot below 1440x900; lanes are full-width so likely fine, but unevidenced. Fix task re-shoots at 1366x768. | low (evidence gap) |
| Keyboard / focus | Lane is focusable (`tabIndex=0`, role application, aria-label); Delete, Ctrl+A, Ctrl+C/V handled on the lane; diamonds are buttons with aria-label and aria-pressed; Enter seeks. No arrow-key nudge (not required). Focus ring not evidenced in shots. | low (evidence gap) |
| Notes ("Copied 1 point", "Pasted n points, skipped m") | Copy note verified by the check; wording is plain and honest. Paste-with-skips note not evidenced in a shot. | ok |
| Diamond tooltip value | Shows raw value "-12.0" / "1.0" without unit (dB, L/R). | low |
| Honest UI / tokens | No fake controls; colours come from existing kf-* styles. | ok |

## Follow-up

One fix task queued: `planning/queue/3554eb1a-FIX-UX-shared-curve-editor-b-review.md` (medium items #1–#3 plus cheap low items), followed by re-review `3554eb1b-UIREVIEW-UX-shared-curve-editor-b-fix.md` (to be queued by the fixer). Review-loop cap: this is the one fix round; anything left after 3554eb1b goes to queue-hold.

Result: done (review complete, verdict FAIL, fix task queued)
