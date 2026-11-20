# UIREVIEW-CE-generators

Agent: claude
Reviewed: `planning/app/shots/ce-generators-mirage-1366x768.png` (only Mirage shot exists), `planning/reports/CE-generators.md`, `docs/help/video/generators.md` (read from `lane-b`; the CE-generators commit `a7ca880c5` is not on develop yet, so the app could not be re-run here).
Target: no concept board; reviewed against the help page and owner UI rules.

## Verdict: FAIL (1 medium, 3 low)

The Library toolbar is clear and honest, but the evidence does not show the generator clip, the inspector Generator group or the missing-generator slate. The help page claims a colour-bars clip and inspector parameters that the shot does not demonstrate.

## Differences
| Element | Expected | App (shot) | Difference | Severity |
|---|---|---|---|---|
| Generators toolbar | Four visible, labelled buttons | Colour bars + tone, Solid colour, Gradient matte, Countdown leader, wrapped under `+ / list / grid / More` | Present and discoverable. No "Generators" caption, so the group is only identified by its labels. | low |
| Generator clip on Video timeline | Help: "a colour-bars clip on the Video timeline" | Video lane shows normal clips, then a black `black` filler. No bars clip. The preview shows a gradient of clip1. | Screenshot does not show a generator clip. Help caption is untrue for the image. | **medium** |
| Clip inspector Generator group | Params visible (colour, standard, tone, label, angle, countdown) | Properties shows the Montage tab (General). No clip is selected. | Not evidenced at all. | **medium** (same fix as above) |
| Missing-generator slate | Evidenced in a shot or test | Not in a shot (builder report mentions it, unit test only) | Unverified visually. | low |
| Themes | All-themes rule | Mirage only (report lists multi-theme as optional follow-up) | Other themes unreviewed. | low |
| Menu row / tokens | Menu row present, shared chips | Menu row present; buttons reuse the Library chip style | None. | none |

## Usability
| Check | Result |
|---|---|
| Duplicate controls | Toolbar, Media menu and Ctrl K all trigger the same commands, per the report (one registry). Not seen in the shot. Accepted. |
| Tier | Primary tier in the Library for four insert buttons is acceptable. Four large chips push the media list down at 1366x768 (the grid is cut to one row). Consider a single "Generators ▾" menu or a collapse, at the fixer's discretion. |
| Ctrl K | Reported working; not evidenced. The fix task asks for a Ctrl K shot. |
| Honest controls | Help says tone is silent for mattes. Preview bars are approximate and export is exact, which is documented in the report and not in the help page. |

## Follow-up
Fix task queued: `planning/queue-b/0400b021a-FIX-CE-generators-review.md`, followed by a review `0400b021b-UIREVIEW-CE-generators.md`.
Result: done (review complete; verdict FAIL)
