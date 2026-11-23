# MIX-v3-suite-gaps — Suite slice 14 (Mixer gaps) on Mixer V3 (2160)

Agent: claude-opus
Result: done

Journey status: Music mix journey — no regression (full suite green); two small additions on the Mix page.

## What / why
The task asked to go through the SuiteUI-NOTES mixer items (61–70, 161–190, 351–380, 511–550, 741–780) and build only the true gaps that need no new engine or audio work. Most items are already covered by the 13 MIX-v3 slices; the rest need engine or Phase-2 features that do not exist yet. Faking those is not allowed, so they are deferred, not drawn. Two real gaps were built:

1. **Suite 528 (and 353): reset every clip indicator at once.** Mix page **More ▾ › Reset clip indicators** plus the held command `music.mixerResetClips` (Tools, no shortcut, not exposed). It clears every strip's clip latch, clip count, max peak and peak hold (`store/trackMeters.ts` `resetAllStripClips`). It is view only: metering keeps running and nothing goes into Undo. The note beside More ▾ says "Cleared clipping on N strips; peak holds reset".
2. **Suite 537: feeder count on bus channels.** Group and return strips show a **←N** tag in the meta row: the tracks routed straight into them (output or a send; a track that does both counts once). An empty bus shows ←0, dimmed (`--muted`), never hidden. Screen readers get a visually hidden line, "<name>: N tracks feed it". The model is `routingGraphModel.directFeederCount`. Indirect feeders are left out on purpose, because the Routing overview **Highlight** already shows the whole path.

Touched modules: `components/music` (Mixer.tsx StripMeta, mixerCustomize.tsx MixerMoreMenu, routingGraphModel.ts, mixer.css), `store/trackMeters.ts`, `shared/commands.ts` (1 held command). Contracts respected: the command registry, shared `Button`/`DetailsMenu`, tokens only, no project-format change, no audio-thread change.

## Checkpoint 1 — inventory (item | covered-by | action)
"Dup" = already built by the named slice, with the commit subject as evidence. "Defer" = needs engine work or a Phase-2 feature (not faked); listed in queue-hold/2160a15b. Rows marked "(not re-verified)" are taken from the Mixer V3 base and were not re-checked in code in this session; the UIREVIEW should confirm them. "Other slice" = the item belongs to the timeline/Suite slice the SuiteUI map assigns, not to the mixer.

| # | Item (short) | Covered by | Action |
|---|---|---|---|
| 61 | Narrow strip readability | MIX-v3-names-fader-trim + FIX-MIX-v3 M2 (meta marks on narrow), FIX meters (Pk/RMS wrap) | Dup |
| 62 | Clearer selected channel | Mixer V3 `.mx-strip.selected` (names-fader-trim head) | Dup |
| 63 | Fader values prominent | names-fader-trim (value chip, fine tag) | Dup |
| 64 | Faders vs meters distinct | Mixer V3 base strip + meters-loudness | Dup |
| 65 | Meter scale markings | Mixer V3 base meter scale | Dup |
| 66 | Pan/width/phase grouping | names-fader-trim (trim + Ø input row) | Dup |
| 67 | Sends/routing easier to inspect | sends-inserts (dest + dB + Pre/Post), routing-dock | Dup |
| 68 | Distinct Master | Mixer V3 master strip + LUFS card (meters-loudness) | Dup |
| 69 | Monitoring/tools tabs | monitor-cues bar + Tools dock | Dup |
| 70 | Listen volume / master hierarchy | monitor-cues + workspaces (Mastering) | Dup |
| 161 | Expanded strips, larger controls | Customize strip width (wide/narrow) | Partial Dup; a 3rd "detailed" width → Defer |
| 162 | Compact/standard/detailed presets | customize-clipboard (width + sections) | Partial Dup; "detailed" → Defer |
| 163 | Reorder strip components | — | Defer (strip module order system not built) |
| 164 | Configurable meter position | — | Defer |
| 165 | Selected channel follows timeline selection | not checked in this slice | Defer (check + build in 2160a15b) |
| 166 | Persistent master on the right | Mixer V3 master strip (not re-verified) | Dup |
| 167 | Floating numeric fader editor | names-fader-trim (value chip typing) | Dup |
| 168 | Fine-adjust indicators | names-fader-trim (fine tag) | Dup |
| 169 | Linked stereo grouping | names-fader-trim (linked outputs "…Out n") | Partial Dup; visual pair bracket → Defer |
| 170 | Channel colours follow tracks | Mixer V3 `--strip-color` = track colour | Dup |
| 171 | Signal-flow overview for selection | routing-dock (Highlight) | Dup |
| 172 | Inserts in processing order | sends-inserts (chips in chain order, reorder) | Dup |
| 173 | Pre/post send indicators | sends-inserts (Pre/Post toggle) | Dup |
| 174 | Compact routing map | routing-dock | Dup |
| 175 | Highlight full signal path | routing-dock Highlight | Dup |
| 176 | Sidechain visible | ref-sidechain (Inspector key picker) | Partial Dup; graph edge → Defer |
| 177 | Routing matrix workspace | — | Defer |
| 178 | Muted/disconnected paths drawn differently | routing-dock (dangling routes draw nothing) | Partial Dup; muted-path style → Defer |
| 179 | Feedback-loop warnings | Mixer.tsx routing: a loop is refused and the reason shown (Mixer.tsx:219 contract) | Dup |
| 180 | Channel details panel | Music Inspector track section | Partial Dup (board channel inspector not built) → Defer |
| 181–190 | Automation visibility / lanes / styles / points / curve handles / values / overview / filter / mode selector / override | Timeline automation (automation lanes, modes read/touch/latch/write/trim; override while touched — existing automation tests) | Other slice (SUITE-timeline-shared / SUITE-keyframes); mixer part: mode per strip exists (cp1 "mixer strip and track header read one mode") |
| 351 | Peak/RMS display modes | meters-loudness (Pk/RMS row) + Customize meter type | Dup |
| 352 | Peak-hold indicators | meters-loudness (Pk = peak hold) | Dup |
| 353 | Consistent clip indicator | Mixer V3 strip clip bar (count, reset) | Dup; **reset-all added (this slice)** |
| 354 | Stereo separation clearer | stereo-focus (Field chip) | Dup |
| 355 | Meters into a monitoring panel | meter bridge (`music.meterOptions`) | Dup |
| 356 | Loudness history graph | meters-loudness | Dup |
| 357 | Correlation meter | stereo-focus (Field chip) | Dup |
| 358 | Clearer LUFS labels | meters-loudness / LUFS card | Dup |
| 359 | Named loudness targets | mixerViews LOUDNESS_TARGETS picker | Dup |
| 360 | Persistent master clip history | strip clip count persists until reset | Partial Dup; master-specific history → Defer |
| 361–370 | Instrument/recording/songwriting/mastering workspaces, session view, instrument browser, armed prominence, perf overlay, transport across studios, musical nav bar | workspaces (Recording/Mastering/Live/Vocal); rest are studio-level | Dup for 362/364; others Other slice / Defer |
| 371 | Channel icons | names-fader-trim meta icon | Dup |
| 372 | Colour inheritance | Mixer V3 `--strip-color` | Dup |
| 373 | Full names in expanded mode | names-fader-trim (40 chars, 2 lines) | Dup |
| 374 | Channel numbers | names-fader-trim (#) | Dup |
| 375 | Channel search/filter | pin-search-nav | Dup |
| 376 | Hide inactive channels | channel list show/hide (pin-search-nav) + folder Hide (folders-groups) | Partial Dup; one-click "hide inactive" → Defer |
| 377 | Type distinction | names-fader-trim type tag (G/R/M/D) | Dup |
| 378 | Grouping separators | folders-groups (folder strip) | Dup |
| 379 | Routing destinations area | sends-inserts + strip Output | Dup |
| 380 | Selected-channel overview | Music Inspector | Partial Dup → Defer (board inspector) |
| 511 | Choose visible strip modules | customize-clipboard (sections) | Dup |
| 512 | Draggable section dividers | — | Defer |
| 513 | Compact EQ graphs | sections-eq-gate (mini EQ curve) | Dup |
| 514 | Plugin names on wide strips | Mixer V3 insert chips | Dup |
| 515 | Send-slot visibility | sections-eq-gate (sends cap) | Dup |
| 516 | Strip preset manager | `music.fxSavePreset` per effect + clipboard | Partial Dup; whole-strip presets → Defer |
| 517 | Expanded faders for selected only | — | Defer |
| 518 | Module ordering system | — | Defer (= 163) |
| 519 | Strip notes | Mixer.tsx `mx-note` (saved, encrypted in protected projects) | Dup |
| 520 | Appearance saved apart from routing | Saved mixer views (mixerViews) | Dup |
| 521 | Meter refresh rates | — | Defer (engine report rate is fixed ~10/s) |
| 522 | Numeric peak readouts | meters-loudness Pk | Dup |
| 523 | Segmented vs continuous meters | — | Defer |
| 524 | Meter colour scale | — | Defer |
| 525 | GR overlays | sections-eq-gate GATE row + MX5a GR | Dup |
| 526 | In/out meters side by side | — (engine pre-fader levels exist; no expanded view) | Defer |
| 527 | Meter bridge workspace | `music.meterOptions` meter bridge | Dup |
| 528 | Reset held peaks | per-strip clip click | **Built (this slice): reset all** |
| 529 | Meter scale range | — | Defer |
| 530 | Loudness panel with history | meters-loudness (Mastering Loudness history card) | Dup |
| 531 | Coloured routing indicators | routing-dock + folders-groups badges | Dup |
| 532 | Graphical routing overview | routing-dock | Dup |
| 533 | Hover to inspect routing | routing-dock Highlight (click) | Partial Dup; hover → Defer |
| 534 | Audio/MIDI/control routing distinct | — | Defer |
| 535 | Routing search | pin-search-nav channel search | Partial Dup → Defer for graph search |
| 536 | Collapse routing groups | folders-groups Collapse | Dup |
| 537 | Connected-track count on buses | — | **Built (this slice): ←N tag** |
| 538 | Bus hierarchy view | folders-groups Groups overview | Dup |
| 539 | Path highlight on bus select | routing-dock Highlight | Dup |
| 540 | Disconnected destinations clear | routing-dock (dangling = nothing drawn), Output picker | Dup |
| 541 | Recording status strip | workspaces Recording + monitor-cues device | Partial Dup |
| 542 | Armed vs selected distinct | Mixer V3 record arm state (not re-verified) | Dup |
| 543 | Input monitoring indicator | Mixer V3 input monitor button (not re-verified) | Dup |
| 544 | Countdown overlay | transport count-in (not re-verified) | Dup (outside mixer) |
| 545 | Recording duration | transport time (not re-verified) | Dup (outside mixer) |
| 546 | Recording control panel | workspaces Recording | Dup |
| 547 | Large transport | workspaces Live (large M/S/R) | Partial Dup |
| 548 | Input clip warnings beside armed tracks | strip clip bar (post) | Partial Dup; input-clip needs engine input meter on strip → Defer |
| 549 | Direct monitoring indication | — (needs hardware state) | Defer |
| 550 | Recording-focused workspace | workspaces Recording | Dup |
| 741 | Long-throw fader | — | Defer |
| 742 | Configurable fader scale | — | Defer |
| 743 | Exact gain beside selected fader | names-fader-trim value chip | Dup |
| 744 | Fine-adjust popup | names-fader-trim (Ctrl drag fine, typing) | Dup |
| 745 | Fader linking indicators | VCA / folders-groups badges | Dup |
| 746 | Copy fader positions | customize-clipboard (Paste special: volume) | Dup |
| 747 | Automated vs manual faders | automation mode on strip (cp1) | Dup |
| 748 | Reset confirmation prefs | fader reset is one undo step (no confirm needed) | Dup (Undo instead of confirm) |
| 749 | Touch status beside faders | automation cp2 (lane overridden while touched) | Dup |
| 750 | Fader movement history | Undo history | Defer for a dedicated view |
| 751 | Collapsible sections | sections-eq-gate | Dup |
| 752 | Independent insert/send heights | — | Defer |
| 753 | Compact pan/width module | Mixer V3 pan + width | Dup |
| 754 | Module visibility presets | Customize + saved views | Dup |
| 755 | Selected channels expand | — | Defer (= 517) |
| 756 | Notes popup | `mx-note` details popover | Dup |
| 757 | Strip focus mode | stereo-focus mix focus / fullscreen | Dup |
| 758 | Processing status in header | names-fader-trim (frozen, Ø, T marks) + PDC row | Dup |
| 759 | Type badges | names-fader-trim type tag | Dup |
| 760 | Layout presets with templates | — | Defer (project template format, G4) |
| 761 | Mastering overview | workspaces Mastering console | Dup |
| 762 | Expandable loudness meter | meters-loudness card | Dup |
| 763 | TP + integrated together | meters-loudness (Integrated/Short/TP) | Dup |
| 764 | Stereo imaging overview | stereo-focus Field | Dup |
| 765 | Mastering chain diagram | workspaces Mastering master chain | Dup |
| 766 | Processing order prominent | sends-inserts chain order | Dup |
| 767 | Reference comparison toolbar | ref-sidechain REFERENCE COMPARISON card | Dup |
| 768 | Mastering notes | master strip note (`mx-note`) | Partial Dup |
| 769 | Export loudness targets | LOUDNESS_TARGETS in the LUFS card | Dup |
| 770 | Delivery summary | — | Defer |
| 771 | Routing matrix | — | Defer (= 177) |
| 772 | Signal path tracing | routing-dock Highlight | Dup |
| 773 | Hover highlight | — | Defer (= 533) |
| 774 | Bus relationship overview | folders-groups Groups overview | Dup |
| 775 | Pre/post distinction | sends-inserts | Dup |
| 776 | Sidechain graphically | — | Defer (= 176) |
| 777 | Routing destination search | — | Defer (= 535) |
| 778 | Compact routing inspector | strip Output + Sends… | Dup |
| 779 | Routing loop warnings | loop refused with the reason (Mixer.tsx) | Dup |
| 780 | Routing minimap | pin-search-nav overview navigator | Partial Dup; graph minimap → Defer |

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit` clean.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3SuiteGaps.test.tsx` → tests 4, pass 4, fail 0.
- `test/mixerV3Strip.test.tsx` (new ←0 + sr-only assertions) → tests 7, pass 7, fail 0. My first version put the count in the strip `aria-label`. That broke 3 tests that find strips by `Channel <name>`, so the count moved to a visually hidden line and the label stays unchanged.
- AGENT-PROMPT UI gate set + studioNav + new test: `qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`, `studioNav`, `mixerV3SuiteGaps` → tests 130, pass 130, fail 0.
- Mixer regression: mixerV3Sections, pdcDisplay, mixerV3RoutingDock, mixerV3FoldersGroups, mixerV3Clipboard → pass (act() warnings only, as before).
- Full `npm test` → tests 7566, pass 7554, fail 0, cancelled 0.
- `npm run build` → ok. `npm run ui:inventory` → 571 commands, "no missing menu items or shortcuts". `npm run docs:map` → MAP regenerated. `npm run help:offline:gen` → 250 pages.

## Checkpoint 2 — harness / shots
Harness paused (planning/NO-APP-HARNESS). No app screenshots were taken. The new chrome is one text button in an existing menu and one meta-row tag that uses the existing `.mx-meta-tag` style plus the `--muted` token. It is theme-safe by construction but not seen in Mirage/Light/HC.

## Fidelity notes / differences
| Element | Board | App | Status |
|---|---|---|---|
| Bus feeder count | not drawn on MixerV3.png (Suite item only) | ←N tag in the meta row | added; may clip on 64 px narrow strips next to group badges (same row limit as UIREVIEW folders-groups low) — unverified, harness paused |
| Reset clip indicators | not on the board | More ▾ entry | added in the overflow menu (no header growth) |

## Follow-ups
- planning/queue-hold/2160a15b-MIX-v3-suite-residual.md: deferred items that need engine or Phase-2 work (hold, not ready).
- The UIREVIEW 2160a15a is already queued by the manager.

## Deviations
- Harness paused, so there are no shots (rule 10).
- Items 181–190 (automation) belong to the timeline slices according to the SuiteUI map. They are not mixer gaps.
