# UIREVIEW-MIX-v3-routing-dock

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 8 low)

Reviewed commit: 6d33fbe28 MIX-v3-routing-dock (built by another session; I did not build it).
Boards read (Read image): planning/designs/concept/MixerV3-ultrawide.png, MixerV3-inspector.png, MixerV3.png.
App shots: **none** - harness paused (planning/NO-APP-HARNESS); the build report lists no shots. Judged from code (src/renderer/src/components/music/mixerRouting.tsx, routingGraphModel.ts, Mixer.tsx tools body l.1376-1391, mixer.css l.453-478), the builder's tests and the boards. Visual items below are therefore "from code"; theme rendering (all 7 themes) and 1366/ultrawide layout are **unverified visually** and owed when the harness resumes.

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
| --- | --- | --- | --- | --- | --- |
| 1 | Where Routing lives | Dock tab row Monitoring · Metering · Mastering · **Routing** · Metronome · Tuner · Controller (MixerV3, inspector); ultrawide: Routing tab of a 520 px side dock | "Routing overview" section, 5th of 9 stacked panels in the Tools dock (after Mastering, before Controller mapping/Metronome/Tuner); no tab row | Placement/grouping only (Flexible tier). At 1366 the docked Tools body must be scrolled to reach it. The dock tab row belongs to MIX-v3-dock-ia, which is **not queued anywhere** (no file in queue/ or queue-hold/) | low (manager: queue MIX-v3-dock-ia) |
| 2 | Graph form | 4 summary boxes Tracks → Buses / FX → Master → Out | per-track graph, 3 columns TRACKS / BUSES / Master, solid outputs, dashed sends (accent-2), dangling routes not drawn | Richer and truthful (shows which track goes where); matches design intent "routing overview" | none (accepted deviation) |
| 3 | Out node | "Out" box after Master | not drawn | MISSING: the mixer model has no hardware-output node to read; master Output is shown on the master strip ("Out 1-2") | low |
| 4 | Ultrawide dock | side dock 520 px, graph fills dock height (NOTES l.16 fixes "tiny Routing dock") | panel spans 3 Tools columns, graph 480 px wide (1.5x), docked body max min(36vh, 520px) | Graph is larger as the notes ask, but stays in the bottom dock, not a side column; height grows with track count (18 units per row x1.5), so a big session scrolls inside the body | low (dock IA follow-up) |
| 5 | HIGHLIGHT · FOLDERS chips | Reverb bus / Drums folder / Group overview | one shared `Button` chip per group, return, folder ("(folder)" suffix), aria-pressed, Clear ghost button, status "N channels feed X" | "Group overview" chip MISSING (no such feature; honest); label "Highlight" instead of "HIGHLIGHT · FOLDERS" | low |
| 6 | Strip glow | "Channels feeding selected bus glow" | feeders: 1 px accent-2 ring + glow; target: 2 px accent ring + glow; graph dims other edges | Target ring uses --accent (Mirage pink), the same hue as the selected-strip outline (Vox lead on boards) - a highlighted bus that is also near the selected strip may read as a second selection | low |
| 7 | Inspector Routing block (In · Mic 1 / Out · Vox bus, Phase/Mono/Sidechain…) | inspector board | not built (no channel inspector yet) | Out of scope (MIX-v3.1-routing); strip Output / Sends… still exist | low (scope) |
| 8 | Drag-to-route in graph | board item 58 / 132 | read-only graph, nothing clickable that does not work | Out of scope; correct not to fake it | none |
| 9 | Labels | full names | track names cut at 16 chars, buses at 11, Master at 8 (`short()`) | Long bus names ("Vox bus reverb") truncated with no tooltip on the SVG text; full name is in the chip below | low |
| 10 | Theme/HC | glow visible in every theme | uses tokens only (--accent, --accent-2, --muted, --text); no raw colours | dimmed edges at opacity .2 may be faint in Light/Gray; unverified (no shots) | low |

## UX checks
- Duplicate controls: none. Highlight exists only in the Routing panel; the inspector "Sends · Highlight bus" is not built, so no second access point yet.
- Priority tier: Routing overview is Advanced (Tools dock) - acceptable; board puts it in a dock tab (also Advanced).
- Labels: clear ("Routing overview", "Highlight", "Clear", status line); explanation is behind the InfoTip "?" (help-text rule respected).
- Command registry: `music.routingOverview` ("Show routing overview") and `music.routingHighlightClear` ("Clear bus highlight"), category Tools, held, registered by RoutingPanel - OK. Keeping them held means Ctrl K cannot reach the panel in an exposed build; exposure decision is the manager's after this review.
- Clutter: no extra hint lines; empty states are short ("No groups or returns yet: every track plays to Master.").
- 1366x768: panel spans 2 Tools columns (full width under 760 px); SVG max-inline-size 100% so it scales down rather than overflowing; needs a scroll inside the docked Tools body (board itself says "Dock fits · scroll if needed").
- Keyboard/focus: chips and Clear are shared `Button`s (focusable, aria-pressed); SVG is role=img with a spoken summary; status is role=status. No raw <button>/<input>.
- Clip-content rule: not affected (mixer only, no clip drawing).
- Data/safety: highlight is memory-only; no project, undo, route or sound change (code: module-level store + useSyncExternalStore).

## MISSING (with reason)
- "Out" node: no hardware-output node in the mixer model.
- "Group overview" chip: no such feature exists.
- Dock tab row / side dock: owned by MIX-v3-dock-ia (unscheduled).
- Inspector Routing block, drag-to-route: MIX-v3.1-routing.

## Outcome
PASS: no high/medium, so no fix task written (cap: no FIX round needed). Lows above are for the manager.
Manager actions suggested: (1) queue MIX-v3-dock-ia (Routing/Metronome/Tuner/Controller as dock tabs, ultrawide side dock) - it is referenced by the NOTES and two build reports but exists in no queue; (2) consider a distinct hue for the route-target ring vs selection; (3) harness shots (1366, 1920, 5120; all themes) when NO-APP-HARNESS is lifted.
Manager SIGNOFF pending.
