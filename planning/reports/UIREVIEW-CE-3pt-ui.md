# UIREVIEW-CE-3pt-ui

Agent: claude
Reviewer: independent (did not build the screen). Product code not changed.
Evidence read: ce-3pt-ui-mirage / light / hc 1366x768 PNGs, report CE-3pt-ui.md. No concept board exists; judged against the task goal and NLE convention (Source monitor with Insert/Overwrite/Replace/Fit buttons, timeline ghost).

## Verdict: FAIL (2 medium, 3 low)

## Difference table
| # | Element | Expected | App (all 3 themes) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Edit strip placement at 1366x768 | Strip fully visible under the source picture, never clipped | "Insert Overwrite Replace Fit to fill" sits on the very last visible row; the Source panel bottom border cuts through the text baseline and the panel scrolls | Primary action row is clipped/at risk of being hidden at the target size | medium |
| 2 | Button affordance | Four visible buttons (shared `Toolbar`/Button tokens: border, fill, hover, icon) | Plain text labels, no border, fill or icon; indistinguishable from captions | Not discoverable as controls; breaks shared-component/token consistency | medium |
| 3 | Shortcut/priority hints | Key hint on each button (tooltip or Ctrl K), disabled state when no In/Out | No hint visible; no evidence of disabled/enabled states | Cannot verify tier/shortcut discoverability from shots | low |
| 4 | Ghost + target lane on timeline | Shot of drag/ghost over a track with lane highlight and Esc-cancel | No shot shows the ghost, target lane, or program In/Out marks; the timeline in all shots is idle | Core feature of the task is unevidenced in screenshots (only the strip is) | low |
| 5 | Theme coverage | HC shows distinct, high-contrast button borders and focus ring | HC is visually identical to Mirage for the strip; no focus ring shown | Focus/HC state unverified | low |

## UX notes
- Menu row, Ctrl K bar, studio pill on left: present and intact.
- "Keys control the source" label is good honest focus feedback.
- Registry access (Ctrl K) and keyboard walk were not evidenced here; report claims commands are registered.

## Fix task
`planning/queue/3799a051a-FIX-CE-3pt-ui-review.md` (items 1, 2, then 3-5 evidence). Review-loop cap applies: one follow-up review, `3799a051b-UIREVIEW-CE-3pt-ui`, only for real defects.
