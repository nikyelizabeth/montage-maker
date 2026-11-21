# Shot matching

Unify the look of clips across a **multi-panel** scene (or match one clip to another) without baking an opaque look. Shot matching **reuses** the same Lab colour statistics → editable grade path as [Match colour](colour-correction.md#match-colour) — there is no second matcher, no network, and no model download.

## Match other panels to this (compositing)

1. Select the clip whose look you want to keep (the reference panel).
2. Open **Selection → Colour** and scroll to **Match colour / shot match**.
3. Set **Strength** (0–100%; 0% changes nothing).
4. Click **Match others to this**.

Mirage samples Lab statistics from Library thumbnails locally and writes **editable** grade controls (exposure, contrast, temperature, tint, saturation) on the lead clip of every other panel in the scene. Existing wheels and curves on those clips stay; you can keep adjusting after the match. One undo step restores the previous grades.

## Match to a chosen reference

- **Match to reference** — pick any other clip in the project as the look target for the selection.
- **Match scene panels** — use another panel in the same scene as the reference and match the selection to it.

Same GradeSpec bake as preview and export. Old projects without a grade open unchanged until you match.

## Notes

- User-initiated only; never runs in the background.
- No brand “match” product names in the UI.
- Related: [Colour correction](colour-correction.md), [Copy and paste look](copy-paste-look.md).

## Screenshots

![Shot match — Mirage](images/lay-shot-match-mirage-1366x768.png)
![Shot match — Light](images/lay-shot-match-light-1366x768.png)
![Shot match — High contrast](images/lay-shot-match-hc-1366x768.png)
