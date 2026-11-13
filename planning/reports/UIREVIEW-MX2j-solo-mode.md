# UIREVIEW-MX2j-solo-mode

Agent: claude-opus
Date: 2026-11-13
Screen: Music Studio > Tools > Monitoring panel, Speakers box, **Solo mode** (In place / AFL / PFL) + Ctrl K "Solo mode: In place / AFL / PFL".
Reviewer did not build this change. No product code touched.

## Verdict: PASS

No high or medium differences. Five low findings below (no fix task queued; the low items are for the visual polish backlog / theme triage).

## Journey status
Music Studio mixing journey: the solo listen mode can be picked from the Monitoring panel and from Ctrl K. No earlier stage regresses in the shots (Speakers, trim, toggles and Cue mix box render as in the MX2i shots, Cue mix simply moves down by one row).

## Images read (checkpoint 1)
| Image | Read |
|---|---|
| planning/designs/concept/MixerV2.png (nearest board; has no monitoring section) | yes |
| planning/app/shots/mx2j-monitor-solo-mirage-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-studio-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-hardware-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-light-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-gray-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-pink-1366x768.png | yes |
| planning/app/shots/mx2j-monitor-solo-hc-1366x768.png | yes |
| planning/app/shots/mx2i-monitor-mirage-1440x900.png | yes |
| planning/app/shots/mx2i-monitor-mirage-1366x768@150.png | yes |
| planning/app/shots/mx2i-monitor-studio-1366x768.png (before/after comparison) | yes |
Also read: planning/reports/MX2j-afl-pfl-solo-playback-wiring.md, src/renderer/src/components/music/MonitorPanel.tsx lines 15-114 (labels, tooltips, control used). No re-shoot needed: the existing shots cover all 7 themes, 1440x900 and 150%.

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Control type | Shared control, same as Speakers Main/Alt and Cue mix 1-4 | Shared `SegmentedControl` (same height, radius, pink selected fill as Main/Alt) | none | — |
| Placement | In Speakers box (manager decision: solo bus feeds main monitor only) | Last row of Speakers box, under "Mute on feedback" | none | — |
| Row label style | Same label style as other rows in the box ("Main trim", "Cue level", "Output": body size, primary text) | "Solo mode" is the small muted inline caption of `SegmentedControl showLabel` | Typography differs within one box; it is the shared component's own label pattern (same as "Height" S/M/L in the Tracks bar), so consistent app-wide, slightly inconsistent locally | low |
| Board fidelity | MixerV2.png has no monitoring section | n/a | Nothing to match; judged on panel consistency only | — |
| Themes: Mirage, Light, Gray, Pink, HC | Readable text, visible selected state, no clipping | All readable; selected AFL clearly filled; HC shows outlined segments; Light uses darker pink with white text | none | — |
| Themes: Studio, Hardware | Distinct theme palette | Pixel-identical to Mirage in this panel (and the whole window) | Pre-existing: mx2i-monitor-studio shot (before MX2j) is also identical to Mirage. Either those themes do not restyle Music Studio or the check script does not apply them. Not caused by this change | low (pre-existing; theme triage) |
| 1366x768 | Fits without horizontal scroll | Fits; "In place / AFL / PFL" fully visible | none | — |
| 150% scale | Fits | Fits on one row, no clipping, no overflow | none | — |
| 1440x900 | Fits | Fits; default "In place" selected | none | — |
| Help text in UI | No explanation paragraphs; tooltips/help page only (owner 2026-11-08) | Explanations are in tooltips + docs/help/music/monitoring.md; the only extra line ("Speakers play the solo bus") is a short status, shown only while a tap is on | none | — |
| Menu row | Present | File Edit View Media AI Tools Window Help present | none | — |

## UX table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | One on-screen control + one Ctrl K command (`music.soloMode`) through the registry; no duplicate on-screen control | — |
| Look-alike buttons with different behaviour | Speakers Main/Alt and Solo mode are both segmented; they are in separate rows and Solo mode carries a visible label, so they are not confusable | — |
| Priority tier | Secondary/Advanced (inside the Monitoring tool panel, not in the transport or track header): correct for a monitor-only option | — |
| "AFL"/"PFL" understandable | Abbreviations are the industry terms; each segment has a full tooltip ("After-fader listen: the mix is unchanged; the speakers play the soloed tracks after their faders"); "In place" tooltip says it matches export. Tooltips are hover-only, so keyboard users rely on the help page | low |
| Ctrl K access | "Solo mode: In place / AFL / PFL" cycles the modes; no default key (manager decision). The command name does not show the current mode; the user sees the result only if the panel is open. Consider a toast/status "Solo mode: AFL" on cycle | low |
| Solo-active feedback | "Speakers play the solo bus" status exists in code but no shot shows it (no track soloed in the check) | low (unverified visually) |
| 1366x768 usability | Control reachable without scrolling with the panel at its default scroll position; Cue mix moves down one row, its controls stay reachable via the panel scroll | — |
| Keyboard/focus | Shared `SegmentedControl` (same component as Speakers/Cue, already passing keyboard checks in MX2i); not re-tested in this review | — |
| Every theme readable | Yes for all 7 shots (see Studio/Hardware note) | — |

## Follow-ups (low, not queued; review-loop cap)
1. Optional: Ctrl K cycle shows a short status/toast with the new mode.
2. Optional: include one shot with a soloed track in AFL to show the "Speakers play the solo bus" status.
3. Theme triage: Studio and Hardware themes look identical to Mirage in Music Studio shots (pre-existing since MX2i at least).
4. Optional: align the "Solo mode" caption with the box's row label style if the design system adds a "row label" variant of SegmentedControl.

Result: done
