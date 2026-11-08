# UX-timeline-states-real
Agent: claude
Result: partial (Music done; Video/Combined state shots and gate checklist not redone)

## What changed
- `ui/ui.css`: loop band, edges and tag are now mint (`--ok`), tag uppercase ("LOOP a-b"); In/Out flags amber (`--warn`); marker pin/drop line take a `--mk` colour; trim grip is `--text` (white).
- `styles.css`: `.arr-clip.selected` gets a 1.5 px `--text` outline.
- `ui/TimelineElements.tsx`: `MarkerPin` takes an optional `color`.
- `components/music/Arrangement.tsx`: ruler draws a `MarkerPin` per section marker (slot colour), the loop label `Loop <bar.beat>-<bar.beat>`, and amber In/Out flags at loop start/end. The hover scrub line now also follows the pointer over the lanes (it was ruler-only) with a time tag.
- Drag bubble ("004 | 3 | 240 · 00:07.250"), trim handles and trim bubble already existed; they were not visible only because the old harness used synthetic events on an empty project.
- New harness `planning/app/checks/ux-timeline-states.mjs`: seeded project (3 section markers + audio clip), REAL mouse via CDP `Input.dispatchMouseEvent`, mouse held mid-drag when shooting.

## Evidence
- `npm run typecheck`: clean.
- `npm test`: tests 2874, pass 2873, fail 0, skipped 1.
- `npm run build`: ok.
- Harness (hw.ps1 check): 7/7 PASS (seeded clip+3 pins, hover line over lanes, drag bubble, loop band + 2 flags + 3 pins `Loop 5.2-7.3`, selected clip + 2 trim handles, trim bubble `11.00 s (−1.00)`, overview).
- Shots: `planning/app/shots/ux-tl-real-{idle,hover,dragging,loop-markers,selected,trimming,overview}.png`.
- Side-by-side: `planning/reports/fidelity/timeline-elements-side-by-side.png` (board left, `ux-tl-real-loop-markers.png` right).

## Not done
- Video/Combined versions of the six state shots (Music only); existing Video shots unchanged.
- Trim bubble text is the existing `11.00 s (−1.00)`, not the board's `trim ↔ +0:00:12`.
- Loop tag is partly covered by the In flag at narrow zoom.
- Gate checklist (Timeline elements) and sign-off not updated.
- No follow-up queue file written: the task text says "no follow-up file".
