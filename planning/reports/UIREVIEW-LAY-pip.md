# UIREVIEW-LAY-pip

Agent: claude
Result: done
Verdict: **FAIL (0 critical/high, 3 medium, 2 low)**. One FIX task and one re-review are reserved: `0900b21a-FIX-LAY-pip-review` and `0900b21b-UIREVIEW-LAY-pip`.

## What I read
- `planning/app/shots/lay-pip-1366x768.png`: Read in full. It is the only shot of this feature.
- `planning/reports/LAY-pip.md`: Read. It is the builder's account only, used to know what should be visible.
- There is no concept board for PiP (task says so), so the review is against ux-guidelines, Layout gallery and Layers Place patterns, and CURRENT-RULES.
- Not reviewable here: the LAY-pip commits sit on `lane-b` (b5aea4847) and are not on develop yet. `docs/help/video/picture-in-picture.md`, `docs/help/video/images/lay-pip-1366x768.png` and the Inspector code are absent from this tree. Their review is deferred to the re-review after the lane B merge.

## Difference table (visual / evidence)
| Element | Expected | App (shot) | Severity |
|---|---|---|---|
| Preview: PiP result | S inset at bottom-right, with G3 border and shadow | Small black inset at the bottom-right of the preview panel; the border/shadow claim is not clearly visible at this size | low |
| Inspector: PiP section (size S/M/L, Add corner, Side by side, Top/bottom) | Visible, since Advanced mode is on | **Not in the shot.** Inspector shows the Clips section (Apply to / Clips / Photo length), cut off at the bottom; the PiP fields are not on screen | **medium** (the main new UI is unevidenced) |
| Layers Place select (Basic + PiP S/M/L optgroups) | Open or at least visible | Not shown | **medium** |
| Themes | Mirage, Studio, Hardware, Light, Gray, Pink, High contrast all readable (CURRENT-RULES all-themes gate) | Mirage only; the builder admits multi-theme shots were deferred | **medium** |
| Preview toolbar, 1366x768 | No clipped chrome | The right end is cut off (the last button at x~997 is half visible, the row ends in a scroll bar). The inspector panel is also clipped at its lower edge. This is probably pre-existing layout, not LAY-pip; it needs confirming | low |
| Undo/redo | Add and apply are one undo step, named consistently with Inspector/Layers | The harness note says "Undo takes it back"; the undo label shown in the UI was not captured | low |

## Usability table (second table)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | The preview toolbar already has "Add panel" and "Draw panel". The Inspector now adds "Add corner" PiP buttons, and Layers Place has PiP corners. Three ways to make a corner inset; this is acceptable if they all run the same command, but the shot cannot confirm that | medium (needs a note in the fix: confirm that one registry command backs all three) |
| Discoverability | PiP lives under Advanced in the Inspector. With Quick/Standard hiding it, a Quick user can only reach it via the Layers Place select. The help page or Ctrl K needs to find it; Ctrl K entries are unverified | medium (shares the fix with the Ctrl K check) |
| Priority tier | Advanced is the right tier for the size ladder; "Add panel" in the preview toolbar is Primary and already exists. No wrong-tier problem seen | none |
| Honest UI | The preset browser provider is `available: false`, so nothing fake is exposed | none |
| Empty inset | New PiP panels stay empty (no media insert); this is safe and truthful. The next step ("assign media to this panel") is not obvious from the shot | low |
| 1366x768 / keyboard | Cannot judge the focus ring or tab order for the new controls from a single screenshot | unverified |

## Medium findings (go into the FIX task)
1. Re-shoot the Inspector PiP section (Advanced, scrolled to it), with the size select open once, at 1366x768.
2. Shoot the Layers Place select showing the PiP S/M/L optgroups.
3. Shoot in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), at least the Inspector PiP section.
4. Confirm that Inspector Add corner, Layers Place and the toolbar share one registry command (one undo name), and that Ctrl K finds "Picture-in-picture". Record the undo label.

## Follow-ups reserved (review-loop cap: one fix + one re-review)
- `planning/queue/0900b21a-FIX-LAY-pip-review.md` (written).
- `0900b21b-UIREVIEW-LAY-pip` follows the fix (the manager copies the template). It also reviews the help page and the Inspector code once the lane B merge lands.

## Commits
Report and FIX task file only (this review changes no product code).
