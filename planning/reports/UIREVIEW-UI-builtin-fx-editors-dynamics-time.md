# UIREVIEW-UI-builtin-fx-editors-dynamics-time — report
Agent: claude-opus
Result: done
Date: 2026-11-19
Verdict: **FAIL** (0 high, 5 medium, 4 low). Fix task queued: planning/queue/3589i1a-FIX-UI-builtin-fx-editors-dynamics-time-review.md (one fix round, then the last review 3589i1b).

Journey: no change (review only, no product code changed).

## Scope and evidence
- Depends met: UI-builtin-fx-editors-dynamics-time was built in 88eb4e770 (cp1-cp3) and da5cb6ab8 / 5d1f4c4a9 / 90ed03c8a (cp4: harness, help, matrix). Reports: planning/reports/UI-builtin-fx-editors-dynamics-time.md and -cp4.md.
- Reference: planning/designs/concept/MixerV2.png (no board for effect editors), docs/spec/ux-guidelines.md, consistency with the 3589h editors.
- Shots read myself (planning/app/shots/fx-dyn-time-*): compressor mirage/light/studio/hardware 1366x768, limiter mirage/hc 1366x768, delay mirage/hardware 1366x768 + light 1440x900, reverb mirage/gray 1366x768 + pink 1440x900, utility mirage 1366x768 + hc 1440x900. Plus MixerV2.png. 15 of 70 shots read. They cover all 5 editors, all 7 themes and both sizes. The remaining shots of each editor are the same layout re-coloured: studio and hardware render the same as mirage in this dialog.
- The shots are older than later editor changes: live GR reaches every insert editor since 4ea24935f, and FIX-R12b-ME4 (4dfa2628c) changed the saturation layout. Before writing any medium finding I checked it against the current code (src/renderer/src/components/music/fx/InsertEditor.tsx, FxVisual.tsx; src/shared/audioInserts.ts). Every medium finding below is still present on develop HEAD 5ddca3ae8.
- No shots exist for gate, chorus/flanger or saturation. Those three editors are therefore not reviewed visually (M5). I did not shoot them here: the harness script is outside this task's Owns, so the fix task extends it.

## Differences (element | reference | app | difference | severity)
| # | element | reference | app | difference | severity |
|---|---|---|---|---|---|
| M1 | Limiter Ceiling unit | 3589i cp1: "limiter mode sample/true-peak with ceiling in dBTP" | True peak selected, curve label "dBTP", Ceiling knob "-1.0 dBFS" (limiter-mirage/hc-1366) | The same value is shown with two different units. FxVisual.tsx:48 switches the unit; the knob format comes from the audioInserts spec (dBFS) and is not overridden | medium |
| M2 | Delay Time knob while Tempo sync on | ux-guidelines: one value per concept, inactive controls look inactive | Time knob "350 ms" looks fully active next to the "1/4 = 500 ms at 120 BPM" readout (delay-mirage/hardware-1366, light-1440); the readout floats alone under Presets, away from Tempo sync / Note value | Two conflicting delay times on screen; the user cannot tell which one plays. Current code has no inactive state for it | medium |
| M3 | Reverb Low cut / High cut | Off when below the off threshold (audioInserts.ts:200 comment "below 20 Hz / below 1000 Hz = off"); SpaceDesigner and conv reverb already show "Off" | "High cut 0 Hz" (reverb-mirage/gray-1366, pink-1440) | Reads as "everything cut" but means off. InsertEditor.tsx:103-104/307 applies `offAtZero` only to convReverb | medium |
| M4 | Utility layout | MixerV2 / 3589h editors: knobs in an even row, toggles grouped | Invert left sits in the knob row; Invert right, Mono, Swap left/right and DC filter share a ragged row; Dry/wet is alone on a third row; "Invert left", "Invert right", "Swap left / right" wrap (utility-mirage-1366, hc-1440) | Cluttered, look-alike grouping with no clear structure | medium |
| M5 | Evidence coverage | task: all part-2 editors in 7 themes, 2 sizes | no shots of gate, chorus/flanger or saturation; 1440 reverb shots older than the RT60 label fix (pink-1440 still shows "2.02 s" on the tail line); all shots older than live GR and ME4 | Gate, chorus/flanger and saturation have never been visually reviewed | medium |
| L1 | Limiter Peak mode segmented | one-line segments (3589h segmented style) | "Sample peak" and "True peak" wrap to 2 lines | wrapping | low |
| L2 | Compressor bottom row | aligned control row | Key high-pass knob, Detector segmented and Dry/wet sit on different baselines | alignment | low |
| L3 | Curve axis labels | labels inside or attached to the plot | "dB"/"dBTP" and "GR –" float in the gap right of the curve's bottom corner | detached labels; acceptable, polish | low |
| L4 | Dialog height at 1366x768 | footer reachable | compressor/reverb: Plugins…/Close footer below the fold (dialog scrolls; scrollbar visible) | needs a scroll, but works | low |
| ok | Compressor transfer curve | knee bend at threshold | bend at -14 dB, soft knee, grid in theme colours | — | ok |
| ok | Reverb decay drawing | label matches the Decay knob | "RT60 2.00 s" top-right (1366 shots, after the fix) | — | ok |
| ok | Themes | readable in all 7 | light/gray/pink/hc readable; HC gives segmented controls and buttons outlines; pink tint consistent | — | ok |
| ok | Shell around the dialog | menu row, studio pill on the left, AI button, Ctrl K | present in every shot | — | ok |

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| check | finding | severity |
|---|---|---|
| Duplicate controls | delay Time knob vs synced note value (M2) | medium |
| Look-alikes | utility switches mixed into the knob grid (M4) | medium |
| Priority tier | Presets / A / Reset primary in the editor header; params secondary; Plugins… in the footer: right | ok |
| Labels / tooltips | dBFS vs dBTP (M1); "0 Hz" meaning Off (M3) | medium |
| Registry / Ctrl K | the editor opens from the strip's Effects dialog; Ctrl K in the shell; no new commands in this screen | ok |
| Obvious next step | "+ Insert" select under the chain; Sends section with a hint to Add return | ok |
| Clutter | utility (M4); compressor bottom row (L2) | medium/low |
| 1366x768 usability | everything reachable; footer needs a scroll (L4); no clipping (builder harness: widthInside true, clipped 0) | low |
| Keyboard / focus | builder harness: every param a Tab stop, Left/Right on segmented; focus rings visible in shots (Presets, Decay knob) | ok |
| GR meter when the engine is stopped | shots: "GR –", no fake value. Live GR has existed since 4ea24935f; the fix task re-checks that it still shows "–" when stopped | ok |
| a11y critical | no axe run in the builder harness for this screen; nothing critical seen in the shots (contrast fine in HC/light); the fix task's re-shoot should include axe | untested |

## Owner rules checked
Menu row present; one page selector on the left; AI button in brand gradient; no help paragraphs in the editor (the sync readout is a value, not a hint); "Music Video" naming in the studio tabs; taskbar-safe (dialog inside the work area). All OK.

## Commits
- this report + queue/3589i1a + task STATE/Status + log line (one commit).

Tests: none run (review only, no code changed).

## Dirty on entry
The worktree started with many modified planning/ files (check scripts, shots, CODEX-LOG/CODEX-TASK, deleted planning/ALERT-A-stray-renderer-music-folder.md) from other sessions. Only this task's files and its own CODEX-LOG line / CODEX-TASK STATE are committed.
