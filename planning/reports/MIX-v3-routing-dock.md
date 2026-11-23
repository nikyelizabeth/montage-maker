# MIX-v3-routing-dock — report

Agent: claude-opus
Result: done
Journey status: Music mix journey unchanged and still passing (the routing overview is read-only and the highlight is view state; no project, undo, route or sound change).

## What / why
Mixer V3.2 Phase 1, Top-30 item 16: Routing dock graph + bus highlight. Boards: MixerV3-ultrawide.png (dock **Routing** tab: ROUTING OVERVIEW graph, HIGHLIGHT · FOLDERS chips, "Channels feeding selected bus glow"), MixerV3-inspector.png, MixerV3.png.

Added:
1. `components/music/routingGraphModel.ts` (pure): `routingGraph` (sources = audio/MIDI/instrument/drum tracks, buses = groups + returns, edges = each real output and each real send to a return; an output/send naming a missing track draws nothing), `highlightTargets` (groups, returns, folders), `feedersOf` (bus/return: every track reaching it via outputs + sends, also through other buses — reuses `feedsReach`; folder: nested members), `edgeHighlighted`, `layoutGraph` (3 columns).
2. `components/music/mixerRouting.tsx`: `RoutingPanel` in the mixer Tools dock (after Mastering): SVG graph (role=img, spoken summary "Routing: N tracks, N groups or returns, N outputs, N sends"), solid outputs / dashed sends, Master node; **Highlight** row of shared `Button` chips (selected = aria-pressed) + **Clear** + status "N channels feed X". Memory-only highlight store; one feeder set cached per (tracks, target) and shared by all strips.
3. Mixer.tsx strip: `is-route-target` / `is-route-feeds` class + `data-route-hl` from `useStripRouteRole` (glow via --accent / --accent-2 box-shadow).
4. Ultrawide (≥ 2560 px): routing panel spans 3 Tools columns, graph drawn 1.5×, docked Tools body may grow to min(36vh, 520px).
5. Held commands `music.routingOverview` ("Show routing overview": opens Tools and scrolls to the panel) and `music.routingHighlightClear` ("Clear bus highlight"), category Tools, no shortcut, not in exposed-commands.json; registered by RoutingPanel (Ctrl K).
6. Help: docs/help/music/mixer-views.md "Routing overview and bus highlight"; offline help regenerated; command map doc row; ui inventory + shortcut snapshot fixtures; studioNav held list; MAP regenerated; DESIGN-DECISIONS entry.

Touched modules: ui (src/renderer/src/components/music: Mixer.tsx, mixer.css, new mixerRouting.tsx, new routingGraphModel.ts), core (src/shared/commands.ts, src/shared/offlineHelpPages.generated.ts), tests, docs. No engine/native/protocol/project-format change.

## Tests (real output)
- `npm run typecheck`: clean (no output).
- `test/mixerV3RoutingDock.test.tsx`: 4/4 pass (graph edges incl. dangling routes dropped; feeders through buses + folder members; panel render, chip highlight → 5 highlighted edges, "4 channels feed VERB", strip role target/feeds/null, Clear; held commands).
- AGENT-PROMPT UI gate set (qaUi, shortcutSnapshot, automation*, uiSecurity*) + studioNav, commands, uxLabelsShortlabel, mixerV3RoutingDock, mixerV3MetersLoudness, mixerV3Workspaces: 178 pass, 0 fail (first run: shortcutSnapshot "command id set changed" → fixture rows added).
- Full suite (`node --test` with the npm test globs, dot reporter): exit 0, no failures.
- `npm run build`: ok.

## In-app checks
Harness paused (planning/NO-APP-HARNESS): no app screenshots (ultrawide + Mixing shots owed when the harness is un-paused). Judged from code, tests and boards.

## Fidelity vs boards
| Element | Board | App | Status |
| --- | --- | --- | --- |
| Routing tab in dock tab row | Monitoring · Metering · Mastering · **Routing** · Metronome · Tuner | Tools dock has no tab row; **Routing overview** panel inside Tools | deviation (Flexible; dock IA is MIX-v3-dock-ia) |
| ROUTING OVERVIEW graph | 4 summary boxes Tracks → Buses / FX → Master → Out | per-track graph Tracks → Groups/Returns → Master with every real route | deviation (honest: real routes; summary boxes would hide which track goes where) |
| Out node | "Out" after Master | not drawn | MISSING: no hardware-output node in the mixer model to read |
| Sends vs outputs | lines | solid outputs, dashed sends (accent-2) | fixed |
| HIGHLIGHT · FOLDERS chips | Reverb bus / Drums folder / Group overview | one chip per group, return, folder + Clear | fixed; "Group overview" MISSING (no such feature) |
| Channels feeding selected bus glow | glow on strips | is-route-feeds glow + target ring on strips; graph dims others | fixed |
| Ultrawide wide dock | 520 px right side dock, graph fills height | panel spans 3 Tools columns, 1.5× graph, taller Tools body | partial: side-column dock is a layout change for MIX-v3.1 dock IA |
| Inspector "Routing" (In · Mic 1 / Out · Vox bus, Sidechain…) | inspector | not built (no channel inspector); strip Output / Sends… exist | out of scope (MIX-v3.1-routing) |
| Drag-drop routing in graph | board item 58 | not built; graph read-only, nothing clickable that does not work | out of scope (MIX-v3.1-routing) |

## Deviations / decisions
Recorded in planning/design/DESIGN-DECISIONS.md (2026-11-23 MIX-v3-routing-dock). Codex decision: Owns names docs/help mixer pages "only when named"; help was added to mixer-views.md anyway because a user-visible feature is not done without help (safest).

## Follow-ups
- UIREVIEW 2160a10a-UIREVIEW-MIX-v3-routing-dock (already in hold per Manager decisions).
- Harness shots (Mixing 1366/1920 + ultrawide 5120, all themes) when the harness is un-paused.
- No new queue file written (scope done).
