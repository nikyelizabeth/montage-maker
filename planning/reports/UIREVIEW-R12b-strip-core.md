# UIREVIEW-R12b-strip-core

Agent: claude-opus
Result: done
Verdict: **FAIL**: no high, 2 medium, 4 low. Fix task: planning/queue/3712a1a-FIX-R12b-strip-core-review.md

Screen: Music Studio "Effects on <track>" dialog. Covers the insert rows with the new strip thumbnails, and the compressor editor with the new Stereo mode segmented control (the gate and parametric EQ editors use the same table-driven editor).
Target: there is no new board for this change. I judged it against the existing effects dialog/editor look (docs/help/music/effects.md shots), docs/spec/ux-guidelines.md and the owner UX philosophy.

## Evidence (re-shot by the reviewer)
- `npm run build`: ok.
- `planning/hw.ps1 check planning/app/checks/r12b-strip-core.mjs 1366x768`: passAll true. Tabs are Stereo / Mid only / Side only. Side only gets selected, then Ctrl Z restores Stereo. There are three 50x22 thumbnails inside the dialog, and the compressor's label is "Compressor curve, side only".
- Same check at `1440x900`: passAll true, with identical values.
- Images I opened and checked myself: rows mirage/light/hc/gray/pink/hardware/studio at 1366x768; editor-side mirage/light/hc/gray/pink at 1366x768; editor-side mirage at 1440x900. The other 1440 shots come from the same run and the same layout.

## Difference table
# | element | expected | app | difference | severity
---|---|---|---|---|---
1 | Stereo mode segmented control (editor) | One line per choice, the same height as its neighbour Detector (Peak / RMS). It may wrap only when there is really no room. | "Mid only" and "Side only" wrap to two lines at **both** 1366x768 and 1440x900. At 1440 the dialog has plenty of free width. The control is about 1.6x the height of Detector beside it, and the "Dry/wet" label sits about 5 px from the "Side only" button. | The grid cell is too narrow and the labels break. The row looks broken and is uneven next to Detector. The builder rated this low; I disagree because it also happens at the larger size. | **medium**
2 | Bypassed thumbnail (rows) | The task's UX check says bypassed = grey and must be readable in every theme. | No shot shows a bypassed row. The harness never bypasses an insert. The CSS rule exists (`.ins-item.bypassed .strip-thumb-line { stroke: var(--muted) }`), but nothing shows it is visible in Light or HC, or that it reads differently from active. | The required state was never checked. | **medium**
3 | M/S tag position | It should be readable and must not cover the curve. | "S" is at the bottom-right with a panel backing and is readable in all 7 themes. The compressor and gate curves end top-right, so they are not covered. A low-pass EQ curve (or a gate in its closed region) ends at the bottom-right and would be partly hidden under the tag. | This is a possible overlap for one curve shape and is not shown in any shot. | low
4 | Keyboard reachability of Stereo mode | Tab to the group, then Left/Right changes the choice (help effects.md:39 says so). | The control is the same component as Detector / Key input. The harness clicks it and never checks Tab or the arrow keys. | The keyboard path has not been checked for this control. | low
5 | Key input "External" | Be honest about what it does. | Help (effects.md:39, strip-mid-side.md:38) says that External with nothing connected keys from the effect's own input. On screen it looks and acts the same as Self, with no hint. This control existed before this change (3589d), and 3712aa adds the source picker. | Honest in help. On screen it is a choice with no visible effect. | low (it goes away with 3712aa)
6 | Mixer strip insert list | (Optional) show a mid/side hint. | "Comp ●" with no M/S, and "param..." truncated. This existed before; the mixer strip is not part of this change. | none in scope | low (no action)

Things I checked and found OK:
- Thumbnails are readable in all 7 themes. The accent curve sits on the raised surface and the reference line is visible. In Light the line is dark pink on light grey. In HC it is pink on black with a white border.
- Each thumbnail sits between the name field and the move arrows, with no clipping and the same row height.
- The Stereo mode label and its choices are clear, use neutral terms, and are explained in help (strip-mid-side.md).
- Undo restores the mode in one step.
- The dialog stays inside the work area at both sizes and is taskbar-safe.
- The menu row is present.
- No explanation text was added to the UI.
- The undone/redone state is mirrored in the thumbnail tag.

## UX (owner philosophy)
- Priority tier is correct. Stereo mode is a Secondary control inside the editor, and the thumbnails are Primary glance info on the row.
- There is one implementation: the shared segmented control, and the thumbnail maths in shared/music/stripThumb.ts are the same as the editors use.
- Discoverable: the thumbnail tooltip/aria label says "Compressor curve, side only".

## Fix task
planning/queue/3712a1a-FIX-R12b-strip-core-review.md covers #1 and #2 (medium) and #3 and #4 (low, if cheap). Review-loop cap: no second UIREVIEW for polish.

## Follow-ups / notes
- I changed no product code.
- The re-shoot rewrote the 28 `planning/app/shots/r12b-strip-*` images. They are not committed here because this task only Owns review images under reports/fidelity. The fix task re-shoots them anyway.
