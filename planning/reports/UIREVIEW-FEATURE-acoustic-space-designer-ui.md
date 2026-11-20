# UIREVIEW-FEATURE-acoustic-space-designer-ui — independent UI review

Agent: claude-opus
Result: done
Release: 1.6.12
Verdict: **FAIL**. There are no high defects, but there are 4 medium ones. Fix task: `planning/queue/3705c1a-FIX-FEATURE-acoustic-space-designer-ui-review.md`.

## Journey status
Music Studio "make my mix sound like a real room" works end to end in the shots: reverb → Measure a room… → Level check → Sweep → Result → Save space → picker shows "Test room", and the readout shows "Test room · 1.99 s · mono". No journey stage is blocked. The defects below are about layout and usability.

## What I looked at (images Read myself)
- 1366x768: panel mirage; level mirage; verdict mirage, light, hc; sweep mirage; result mirage, light, hc; saved mirage, light.
- 1440x900: panel mirage; verdict pink; sweep gray; result mirage, hardware; saved studio.
- I spot-checked every theme (mirage, light, studio, hardware, gray, pink, hc) in at least one wizard step. The builder's report was read for context only.
- I did not re-shoot. The shot set is complete. There are no measuring-progress shots: the null device clock runs faster than real time, and the builder says so.
- Not run: Tab-order, Escape and focus-return checks. Unit/jsdom tests and the harness cover them, according to the builder; I saw no shot of them. They are listed as items to confirm in the fix task.

## Standing owner rules
| rule | result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) | present in every shot |
| "Music Video" naming | studio tab says "Music Video" |
| Help text out of the way | ok: no paragraphs in the wizard. Only a short verdict line and the "Keep the room quiet: N s left" progress hint |
| Tokens / typography | the dialog uses the shared Dialog and its tokens. Slider value chips use the mono digit font (same as the knob readouts) |
| Taskbar-safe dialog | the wizard stays inside the window at both sizes in every step |
| All themes readable | text is readable everywhere. See the verdict box in Light (row 5) |
| Command registry / Ctrl K | `music.measureRoom` "Measure a room…" is registered (src/shared/commands.ts:210), with shortLabel "Measure room" and the needs unlocked / music+combined / writable. It is held from the automation API (manager decision) |

## Difference table (look)
| # | element | expected (guideline / sibling dialog) | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Result step slider values at 1440x900 | each value sits next to its own slider (builder fixed the "0 Length" collision) | at 1440 (mirage, hardware) the left column's values "0" sit at x≈712, touching the right column's labels: reads "0 Length (ms, 0 = all)" and "0 Fade out (ms)". At 1366 the gap is fine | the fix only holds at one width. The values read as part of the wrong control | **medium** |
| 2 | Wizard width across steps | Dialog size="L" is a fixed L width (sibling dialogs such as Export mix keep their width between views) | Level ≈ 240 px, Sweep ≈ 250 px, Result ≈ 750 px. The dialog jumps in size and position at each step | the frame jumps and Next/Start sit in a different place each step. The narrow steps look cramped next to the 560 px effects dialog | **medium** |
| 3 | IR panel layout when a saved space exists (saved-*, all themes) | label above control, rows aligned left (ux-guidelines form layout) | the "IR source" segmented control drops to the bottom of a tall row. Empty space appears above it on the left (≈80 px at 1366, ≈60 px at 1440), while Import / Measure / Saved space stack on the right | wasted space and an unbalanced row. The source switch looks detached from its label row | **medium** |
| 4 | IR panel buttons at 1366 (panel-*) | one action row | Import impulse response… and Measure a room… stack vertically at 1366; at 1440 they share one row with IR source | acceptable wrap, but adds height (see 3) | low |
| 5 | Level verdict box | state message (status/notice style, e.g. `fx-notice`) | a bordered box that looks like a text field. In Light its grey fill reads as a disabled input. The green "ok" border is thin | look-alike: reads as an input, not a status. Readable in every theme | low |
| 6 | "IR source" label | left-aligned labels like "Impulse response", "Saved space", "Fallback space" | centred above the segmented control, in smaller muted text | inconsistent label style | low |
| 7 | Result overview | waveform/decay visible | with the null-device tap, only one spike plus a dotted baseline shows. There is no time axis | expected with synthetic data. A real room would show a decay | low |
| 8 | Slider value chips | value text like other music sliders | the values are small mono chips, right-aligned ≈70 px from the slider end at 1366 | a little detached. Ties in with #1 | low |

## UX table (owner philosophy 2026-11-08)
| # | topic | finding | severity |
|---|---|---|---|
| U1 | Duplicate controls | none: Import, Measure and the Saved space picker each do one thing. The Ctrl K command and the button share one registry implementation | ok |
| U2 | Look-alike buttons, different behaviour | Footer secondary buttons are not consistent. Level shows "Cancel" (closes the wizard). Sweep shows "Back" with no Cancel, so only × closes. Result shows "Measure again" with no Cancel. During measuring, "Cancel measuring" appears. The secondary slot changes meaning every step | **medium** |
| U3 | Priority tier | Measure a room… as a secondary button next to Import is right: same tier, same kind of action (getting an IR) | ok |
| U4 | Unclear labels | "Length (ms, 0 = all)" puts a rule into a label; better is "Length (ms)" with the value showing "All" at 0. "Test level" is clear with dBFS values. The verdict "Good level (peak -12.0 dBFS)." is clear (trailing full stop is inconsistent with other status lines). The "low"/"clipping"/"none" wording is not shown in any shot (only the ok state was shot) | low |
| U5 | Next step obvious | Level: Next disabled until a verdict, then primary: clear. Sweep: "Start measuring" primary: clear. Result: "Save space" primary: clear | ok |
| U6 | Leaving with unsaved result | On Result, × closes and calls `audio:space:clear` with no confirmation. A 10 s measurement and all shaping are lost on a mis-click | **medium** |
| U7 | Clutter vs wasted space at 1366 | see look #3/#4: the empty block left of the stacked buttons | (look #3) |
| U8 | Keyboard / focus | Not shown in shots. The builder notes focus returns to "Measure a room…" and its title tooltip then shows. Harness/axe found no serious/critical issues. Tab order and Escape need confirming in the fix task | low (untested here) |
| U9 | All-themes readability | verdict border colours, overview bars and slider values are readable in all 7 themes. Light-theme verdict fill: see look #5 | low |

## MISSING (stated by the builder, not counted as differences)
- Editing an imported IR file with these controls: needs a decode-to-memory path in main (out of scope by task text).
- Stereo spaces (two measurements): manager decision, later.
- Real-room hardware run (Scarlett Solo 3rd gen): hardware unverified.
- Remove / rename a saved space in the UI: the model supports `removeSpace`, no control yet.
- Measuring-progress frame shot: the null clock is too fast. Covered only by the jsdom Cancel test.

## Follow-ups
- Fix task queued: `planning/queue/3705c1a-FIX-FEATURE-acoustic-space-designer-ui-review.md` (items 1, 2, 3, U2, U6, plus low items 5, 6, U4 if cheap). By the owner rule of 2026-11-13 03:33, a second review follows only for blocking/major defects.
- Manager: SIGNOFF line after the fix.

## Stale re-promotion 2026-11-20 (Agent: claude-opus)
The runner promoted this task again. The review was done in 221aec299 and the fix round (3705c1a) landed in f4dd56303 (full npm test 5402 pass / 0 fail). The review-loop cap (one UIREVIEW + one fix round) is reached and no new review or fix task is queued. Result: done. The manager still writes the SIGNOFF line.

## Dirty tree on entry (not committed by me)
Many tracked planning/ files were modified on entry (docs/MAP.md, planning/CODEX-LOG*.md, CODEX-TASK*.md, CURRENT-RULES.md, planning/app/checks/*.mjs, planning/app/shots/*.png …). They were left untouched and not committed.
