# UIREVIEW-FIX-mixer-owner-pass-review
Agent: Claude
Result: done
Verdict: FAIL (medium). One review only (review-loop cap); remaining items go to queue-hold.

Evidence read: planning/designs/concept/MixerV2.png and all 9 shots `mixer-owner-{docked,undocked}-*`. Only the undocked Mirage shots exist (no undocked light/hc), so the floating panel is not checked in Light/HC. No product code changed.

## Checks asked for
| Check | Result |
|---|---|
| Docked tools capped (~35%), strips keep a full fader | 1920x1080: PASS, tools area is ~28% (y 700-985) and the fader is ~85px. 1366x768: the tools area is not visible at all, below a scrolling page. The strips fill the viewport and the fader is ~85px. The cap cannot be seen, and the page scrolls. |
| Strips keep M/S/R row | PASS at both sizes. |
| Strips keep the output row ("Master" / "-> bus") and the Master foot | FAIL. Docked 1920 and 1366 show only "..." under M/S/R; the output label is missing. The undocked 1920 shot shows "Master" on each strip, so the dock cap clips it. |
| Floating panel: Speakers (Solo mode), Main trim, Cue mix, no horizontal clipping | Mostly PASS. No horizontal clipping at 1920 or 1366. Solo mode (In place / AFL / PFL) is half cut at the bottom edge of the panel at both sizes (docked 1920 too). It is reachable by scrolling but not visible at first sight. |
| Dock row shows "Tools" + info tip, not a help line | PASS (docked 1920, all 3 themes). The floating panel header says "More tools"; that is fine. |
| Themes (Mirage, Light, HC) | Docked: readable text, visible controls, focus/selection OK in all three. Undocked: Mirage only, so Light/HC floating is untested. |

## Differences vs MixerV2.png and findings
| ID | Element | Board | App | Severity |
|---|---|---|---|---|
| D1 | Strip output row ("-> Drum bus" / "Master") when docked | Shown at strip foot | Clipped, only "..." shown (1920 and 1366 docked) | medium |
| D2 | 1366x768 docked: tools area | n/a | Pushed below the fold; the Mix page scrolls and LUFS "Measure" is also cut off. The user cannot see that tools exist without scrolling. | medium |
| D3 | Floating panel: Solo mode row clipped at the bottom, Meters section not visible | n/a | Initial panel height cuts the third row. The panel can be resized or scrolled. | low-medium |
| D4 | Fader height | ~210px, long fader | ~85px docked (1920 and 1366), ~290px undocked | low (accepted trade-off while docked) |
| D5 | Strip content (inserts as chips, sends bars, phase readout, VCA row, loudness readout) | Present | Empty "+" slots, no VCA row; Mixer V3 scope | accepted low (manager) |

## UX table
- Duplicate controls: none new.
- Priority tier: strips are Primary and their output row is lost to the Secondary tools area (D1). That is the main finding.
- Small-window usability (1366x768): the page scrolls and the tools area is hidden (D2).
- Labels: "Tools" + info tip is OK. The unlabelled "..." under M/S/R shows no output name at all.
- Keyboard/focus: focus rings are visible on all 3 themes in the docked shots; not exercised in the floating shots.

## Follow-up
Per the review-loop cap, no new review. A fix is parked in `planning/queue-hold/3600-FIX-mixer-docked-output-row-and-1366-tools.md` for D1-D3.
