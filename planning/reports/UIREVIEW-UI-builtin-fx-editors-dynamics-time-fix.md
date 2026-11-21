# UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix — report (last review round)
Agent: claude-opus
Result: done
Date: 2026-11-21
Verdict: **PASS (fix round)** — every finding of the previous review (M1-M5, L1, L2) is fixed and proven in the shots; 0 high. 2 medium UX items not in the previous list (they existed before the fix and are not regressions) and 7 low items remain. Per the review-loop cap (manager 2026-11-10 04:20) they go to the polish backlog: planning/queue-hold/3589i1c-POLISH-builtin-fx-editors-dynamics-time.md. No fix task queued.

Journey: no change (review only, no product code changed).

## Scope and evidence
- Fix commits reviewed: c0d08105a (cp1+cp2), 4123295d7 (cp3 harness + shots), e83a77160 (cp4+cp5 help/report). Builder report: planning/reports/FIX-UI-builtin-fx-editors-dynamics-time-review.md.
- Target: planning/designs/concept/MixerV2.png styling (no board for effect editors), docs/spec/ux-guidelines.md, consistency with the 3589h generic/EQ editors (manager decision).
- Shots are from the current build: `git log` on planning/app/shots/fx-dyn-time-* ends at 4123295d7; none are dirty in the worktree.
- Shots I read myself (31 + the board): all 9 types (compressor, gate, limiter, delay, chorus, flanger, reverb, saturation, utility) in Mirage, Light and High contrast at 1366x768 (27 shots); delay-mirage, chorus-pink, utility-gray, limiter-studio at 1440x900 (4 shots, also cover Pink, Gray and Studio); MixerV2.png.
- One code check: `src/renderer/src/components/music/fx/InsertEditor.tsx:334` sets `inactive` only on the free Time/Rate knob while sync is on (confirms N2 below).

## Previous findings (checkpoint 1)
| # | previous finding | verdict | proof (shot) |
|---|---|---|---|
| M1 | Limiter Ceiling knob "dBFS" next to a dBTP curve | **fixed** | limiter-mirage/light/hc-1366, limiter-studio-1440: True peak selected, curve "dBTP", knob "-1.0 dBTP" |
| M2 | Delay Time knob active while Tempo sync on; readout floating under Presets | **fixed** | delay-mirage/light/hc-1366, delay-mirage-1440: Time knob, label and "350 ms" dimmed; "1/4 = 500 ms at 120 BPM" sits right after the Note value select. Chorus Rate dimmed the same way (chorus-mirage/hc-1366, chorus-pink-1440) |
| M3 | Reverb High cut "0 Hz" meaning Off | **fixed** | reverb-mirage/light/hc-1366: High cut "Off", Low cut "150 Hz" |
| M4 | Utility switches mixed into the knob grid, wrapped labels | **fixed** | utility-mirage/light/hc-1366, utility-gray-1440: knob row Gain, Balance, Width, Dry/wet; switch row Invert left, Invert right, Mono, Swap left / right (one line each); DC filter on a second switch row (allowed by manager decision) |
| M5 | No gate/chorus/flanger/saturation shots, stale reverb shots | **fixed** | gate-, chorus-, flanger-, saturation-{mirage,light,hc}-1366 exist and are current; reverb RT60 label "2.00 s" off the tail line |
| L1 | Peak mode "Sample peak"/"True peak" wrap to 2 lines | **fixed** | limiter-*-1366 and -studio-1440: pills "Sample" / "True peak", one line |
| L2 | Compressor bottom row on different baselines | **fixed** | compressor-mirage/light/hc-1366: Key input / Detector segmented centred in their rows; Dry/wet shares the Stereo mode row. Grid still reads as three columns of mixed controls, see L-d note |
| L3 | Curve axis labels "dB"/"dBTP" and "GR –" float beside the curve | not fixed (was not in the fix scope) | compressor/gate/limiter all themes → backlog L-c |
| L4 | Footer below the fold at 1366x768 | not fixed (accepted; footer reachable, dialog body scrolls) | compressor/gate/limiter/reverb-1366 → backlog L-g |
| GR stopped | must read "–" with the engine stopped | **ok** | compressor/gate/limiter all shots: "GR –" |

## Differences now (element | target | app | difference | severity)
| # | element | target | app | difference | severity |
|---|---|---|---|---|---|
| N1 | Chorus / flanger "Rate sync" switch placement | delay grouping (sync switch directly before Note value + readout); 3589h consistency: same control in the same place in look-alike editors | chorus: Rate sync at the far right of the Voices/Stereo spread row, Rate knob top-left, Note value bottom-left (chorus-mirage/light/hc-1366, chorus-pink-1440). Flanger: Rate sync in the middle of row 2 between Stereo spread and Note value (flanger-*-1366) | The switch that decides which of Rate / Note value plays is far from both, and sits in a different place in two look-alike editors | medium |
| N2 | Note value select while sync is OFF | ux-guidelines: inactive controls look inactive (the M2 rule, mirrored) | flanger-mirage/light/hc-1366: Rate sync off, Rate "0.3 Hz" active AND Note value "1/1" looks equally active. Code: only the free knob gets `inactive` (InsertEditor.tsx:334); delay/chorus behave the same with sync off | The user cannot tell from the controls which value plays; same class as M2 | medium |
| L-a | Switch labels | one-line labels (M4 rule applied to utility) | "Tempo sync" (delay), "Rate sync" (flanger), "Auto gain" (saturation) wrap to two lines; chorus "Rate sync" is one line | inconsistent wrapping | low |
| L-b | Utility DC filter | switches in one row | DC filter alone on a second switch row at the 510 px editor width (utility-*-1366, -gray-1440) | ragged row; allowed by manager decision | low |
| L-c | Curve labels (prev. L3) | attached to the plot | "dB"/"dBTP" and "GR –" float in the gap right of the curve | detached | low |
| L-d | Gate Look-ahead select | knob grid: label centred below control | Look-ahead select squeezed between Key high-pass and Hysteresis knobs, label left-aligned above the select, Hysteresis label nearly touching it (gate-*-1366) | look-alike cell with different layout | low |
| L-e | Reverb RT60 overlay | editor readouts use the shared value font | "RT60 2.00 s" in a wide display font, different from every other readout; Decay knob shows "2 s" for the same value | font/precision mismatch | low |
| L-f | Inactive knob in High contrast | HC: readable text | delay/chorus-hc-1366: dimmed "350 ms" / "0.8 Hz" at opacity 0.45 is low contrast (inactive controls are exempt from WCAG contrast, but HC users rely on it) | consider a higher opacity in HC | low |
| L-g | Dialog height at 1366x768 (prev. L4) | footer reachable | compressor/gate/limiter/reverb: body scrolls, footer visible | needs a scroll, works | low |
| ok | Styling vs MixerV2 | dark raised panel, accent knobs/pills, tokens | consistent in every theme read; pink accent knobs, pill segmented, mono value readouts | — | ok |
| ok | Themes | readable in all 7 | Mirage, Light, HC, Pink, Gray, Studio read; no invisible/clipped controls; HC outlines segmented/buttons/selects | — | ok |
| ok | Shell | menu row, studio pill left, AI button, Ctrl K | present in every shot | — | ok |

Note: the oversampling tooltips visible in compressor/limiter/saturation shots are the harness hovering the focused segment, not a layout fault.

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | finding | severity |
|---|---|---|
| Duplicate controls | delay Time vs Note value: resolved (inactive + readout beside Note value). Sync off: Note value looks live next to the active knob (N2) | medium |
| Look-alikes with different behaviour | Rate sync in different positions in chorus vs flanger (N1); gate Look-ahead select styled differently from its knob neighbours (L-d) | medium / low |
| Priority tiers | Presets / A / Reset primary in the editor header; params secondary; Oversampling and Stereo mode lower; Plugins… in the footer: right | ok |
| Labels / tooltips | dBTP, Off, Sample/True peak fixed; inactive tooltip present per builder harness | ok |
| Keyboard / focus | builder harness: every param a Tab stop (inactive knob still tab 0), segmented Left/Right; focus rings visible in shots (Presets, Decay time, Voices "2", Oversampling "1x") | ok |
| Clutter vs wasted space | utility now clean; compressor/gate use three loose columns with gaps on the right (acceptable) | low |
| 1366x768 usability | all reachable; dynamics/reverb scroll (L-g) | low |
| All-themes gate | every theme readable; HC inactive text dim (L-f) | low |
| GR meter stopped | "GR –", no fake value | ok |

## Owner rules checked
Menu row present; one page selector on the left; AI button in brand gradient; no help paragraphs in the editor (sync readout is a value); "Music Video" naming; dialog inside the work area. All OK.

## Commits
- this report + planning/queue-hold/3589i1c-POLISH-builtin-fx-editors-dynamics-time.md + CODEX-TASK STATE/Status + CODEX-LOG line (one commit).

Tests: none run (review only, no code changed).

## Dirty on entry
The worktree started with many modified planning/ and docs/ files from other sessions (docs/FLAKY.md, docs/HEALTH.md, benchmarks, journeys results, planning/app/checks/*, planning/app/shots/* of other checks, deleted planning/ALERT-A-stray-renderer-music-folder.md). None are committed by this task except planning/CODEX-TASK.md (STATE/Status) and the CODEX-LOG line.
