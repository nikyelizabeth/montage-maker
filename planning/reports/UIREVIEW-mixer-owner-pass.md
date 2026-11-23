# UIREVIEW-mixer-owner-pass
Agent: claude
Result: done
Verdict: **FAIL (medium)** — the nine owner items are fixed; two layout problems in the new docked/floating tools arrangement remain.

Evidence read: MixerV2.png, owner photo mixer-1-full.jpg, app shots mixer-owner-{docked,undocked}-{mirage,light,hc}-{1920x1080,1366x768} (docked mirage/light/hc and undocked mirage each size; light 1920 and hc 1366 docked read in full, others spot-checked via the same layout).

## The nine items
| # | Item | Result |
|---|---|---|
| 1 | Strip packing + Master after strips | OK: strips packed left, Master right of Return 2, LUFS meter after it; no stretched strips (owner photo showed full-width stretch) |
| 2 | Tools layout | PARTLY: grid of Monitoring / Cue mix / Meters is clean at 1920 docked; see D1, D2 |
| 3 | No unfinished assistant | OK: no Assistant block in the master/tools area |
| 4 | WIDTH label | OK: "WIDTH" reads fully, no truncation (owner photo: "WIDTH" clipped) |
| 5 | Numeric font | OK: dB readouts use the UI numeric face consistently |
| 6 | Tabs single line | OK: All/Tracks/Buses/FX returns/Narrow-wide on one row at both sizes |
| 7 | Empty slot "+" | OK: "+" per empty insert slot in every strip incl. Master |
| 8 | Pan caption | OK: "PAN" beside knob |
| 9 | Group/return colour bar | OK: Group 1 blue, Return 1 orange, Return 2 yellow, distinct top bars in Mirage, Light, HC |

## Differences (board MixerV2 / owner photo vs app)
| Element | Board | App | Severity |
|---|---|---|---|
| D1 Docked tools at 1920x1080 | n/a (board has no tools dock) | docked tools take ~340 px; strips shrink to ~350 px tall, fader travel is short and the bottom of every strip (M/S/R/lock row, output) and the whole Master foot ("0.0 dB" cut) are clipped under the Add group row | **medium** |
| D2 Floating "More tools" panel (1920 and 1366) | n/a | Monitoring column is cut off on the right (Speakers box: "Solo mode … In place | A" with Alt/AFL/PFL clipped; Main trim dB readout touches edge; Cue mix box cut at the "1 2 3 4" row), panel covers Snapshots and the LUFS meter | **medium** |
| D3 1366x768 docked | n/a | the tools are not visible without scrolling the page; strip M/S row and Master foot are only reachable by scrolling; Measure button under LUFS cut | low (scroll works; acceptable at this size) |
| D4 Master strip footer | M/S + output label | Master shows Read + "..." but no M/S buttons | low (backing feature: master has no mute/solo) |
| D5 Insert slot content/fader | board shows named inserts, GR meter, thicker faders | empty strips only (no plugins in test project); faders thinner than board | low |
| D6 Themes | n/a | Mirage, Light, HC all legible; HC fader handles and borders visible; Light pan rings pale (low contrast on Return 2) | low |

Missing, with reason: board sends sliders, VCA row and "Narrow / wide" as two-state pills (Mixer V3 redesign items, not defects of this pass).

## UX table
| Check | Finding |
|---|---|
| Duplicate controls | none seen; Dock/Undock/× appear once per mode |
| Priority tier | Monitoring/Cue/Meters (Secondary) get more space than the faders (Primary) when docked at 1080p: wrong priority (D1) |
| Labels | "More" (transport) and "More tools" (panel) read as the same thing; fine, but the dock row text "Tools: recorder, monitoring, … memory" is a help line (rule: help text behind "?") |
| Small window | 1366x768 keeps strips usable; tools off-screen below the fold |
| Keyboard/focus | not exercised in shots |

## Fix task
One fix round queued: `planning/queue/1600b-FIX-mixer-owner-pass-review.md`, then a new review follows it. Review-loop cap reached after that; anything further goes to queue-hold.
