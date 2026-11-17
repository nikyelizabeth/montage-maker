# UIREVIEW-FEATURE-convolution-reverb

Agent: claude-opus
Result: done (verdict FAIL, medium differences). Fix task: planning/queue/3705a1a-FIX-FEATURE-convolution-reverb-review.md

## Verdict: FAIL (4 medium, 3 low; no high)
The feature works and is honest: the import button, file readout, fallback line, refusal line, the "Fallback space" label and the own-file decay label all do what they say. The editor fails on layout and labels. It has a 3-line explanation banner in the working UI, the "Fallback space" dropdown is clipped, the cut filters show "0 Hz" when they are off, and the IR source switch sits at the bottom, away from the import button it unlocks.

## Evidence read (Read tool, both images opened)
- Board: `planning/designs/concept/MixerV2.png`. No dedicated effect-editor board exists (UI-builtin-fx-editors-cp3 report: "no editor board exists"), so the target is MixerV2 styling + docs/spec/ux-guidelines.md + standing owner rules.
- App shots (taken by 3705a / 3705a0c harness `conv-ir-import.mjs`, desktop mode, isolated profiles):
  - `planning/app/shots/conv-ir-stereo-mirage-1366x768.png` (own file chosen, stereo IR)
  - `planning/app/shots/conv-ir-stereo-hc-1366x768.png`
  - `planning/app/shots/conv-ir-stereo-nofile-light-1366x768.png` (own file, nothing chosen: fallback)
  - `planning/app/shots/conv-ir-refused-mirage-1440x900.png` (3-channel refusal + fallback)
- The other themes (studio, hardware, gray, pink) exist for both sizes. I did not open them. The mirage/hc/light shots show the same layout. No new shots were taken because the evidence was enough for a verdict.

## Differences: element | board / target | app | difference | severity
| element | board / target | app | difference | severity |
|---|---|---|---|---|
| "Custom settings on Convolution reverb…" banner | Owner rule 2026-11-08 02:29: no explanation paragraphs in the working UI; hints go behind "?" | 3-line accent Notice at the top of the editor, in every shot (ProModifiedHint, Standard level) | The editor is already open, yet the banner says to "open this editor or search Ctrl K…". It is self-referential and takes about 60 px of vertical space at 1366x768. It should be a compact "● Custom settings" chip with a "?"/tooltip, or hidden while this editor is open | medium |
| Fallback space dropdown | ux-guidelines: no clipped controls/text | Shows "Studio ro" / "Studio roc" (truncated) at both 1366 and 1440 | The selected value is clipped. Widen it to fit the longest built-in space name, or let it span the label column | medium |
| Low cut / High cut readouts | Honest, clear labels (UX check: unclear labels) | "0 Hz" for both (def 0 = filter off, `audioInserts.ts:147-148`) | "High cut 0 Hz" reads as "cut everything". Show "Off" when the value is 0 (display only, no project/param change) | medium |
| IR source switch position | Next step obvious; controls grouped by task | The "IR source Built-in / Own file" segmented control is at the bottom of the knob grid, between Output gain and Dry/wet. Import button + readout sit above, under the drawing | The control that decides whether the import matters sits far from it and is laid out like a knob cell. Move IR source to the row with the Import button (IR source → Import → readout), above the knobs | medium |
| Decay label vs readout precision | Consistent units | Drawing "Hall IR stereo.wav · 1.5 s", readout "… · 1.50 s · stereo" | Two precisions for the same length | low |
| Fallback space label + knob grid alignment | Grid alignment like the other editors (MixerV2 cells) | The label+select cell is taller than the knob cells, and the Pre-delay knob row starts lower/offset | Minor misalignment of the first row | low |
| Decay drawing area | Board strips use full-width visuals | The drawing is about 55% of the editor width, with empty space to its right | Minor. Could span the editor width like the EQ curve | low |
| Import button | Shared Button, secondary | Shared Button secondary, tooltip lists the limits | ok | — |
| File readout / fallback / refusal | Own lines, refusal in danger colour, readable | Matches (refusal red in mirage; fallback line in light) | ok | — |
| Themes | Every theme readable | mirage, light and hc are readable and nothing else is clipped. The other 4 themes were shot but not opened by me | ok (partial look) | — |

## UX check (owner philosophy 2026-11-08)
| item | finding | severity |
|---|---|---|
| Duplicate controls | None. The button and Ctrl K `music.fxImportIr` share one implementation (`choose`) | ok |
| Look-alike buttons with different behaviour | "A" (A/B) next to Presets/Reset is a bare letter. This is the existing editor pattern, not new | low (pattern-wide, not this task) |
| Priority tier | Import is primary on the editor, advanced in Ctrl K: ok. The IR source switch is primary but placed like a secondary knob cell (see table) | medium (counted above) |
| Labels / tooltips | "Impulse response" becomes "Fallback space" under Own file, with a tooltip: clear. "Decay trim" with 100 % is understandable but has no unit hint. "0 Hz" cut filters are unclear (above) | medium (counted above) |
| Import in Ctrl K | Yes: "Import impulse response…" (`music.fxImportIr`, 3705a report) | ok |
| Next step obvious | With Built-in selected, the user has to find the IR source switch at the bottom before an import makes sense | medium (counted above) |
| Clutter | The 3-line banner is the main clutter | medium (counted above) |
| 1366x768 | The editor needs a scroll for Sends. The banner costs about 60 px | covered above |
| Keyboard / focus | Not shown in the shots. Untested in this review. Fix task to include a Tab walk through IR source → Import → knobs | untested |
| Screen reader names | Fallback/refusal use `output role=status/alert`. The segmented control has a visible "IR source" label. No axe run in evidence | untested (fix task runs the a11y check) |

## Codex decisions
- Fix task file name: `3705a1a-…`, not the `3591a1a` written in the task text. The parent was renumbered to 3705a, and CURRENT-RULES says never to reuse an old number. 3705a1a sorts right after this review and before 3705b.
- The banner comes from the shared `ProModifiedHint`, so a change there affects every effect editor. The fix task owns that file and must keep the indicator (data stays visible) while removing the paragraph.

## Not changed
No product code, tests, baselines or SIGNOFF.md. Dirty planning/* paths present on entry (logs, checks, shots) were not committed.
