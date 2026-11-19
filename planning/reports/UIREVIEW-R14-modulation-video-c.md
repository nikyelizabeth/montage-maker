# UIREVIEW-R14-modulation-video-c — independent UI review
Agent: claude-opus
Result: done — **Verdict: FAIL** (1 medium, 5 low). Fix task: planning/queue/0200a4bb1a-FIX-R14-modulation-video-c-review.md (no second UIREVIEW, review-loop cap).

Screen: Music Video studio › Modulation dialog › "Modulate picture" group with the new **Apply to** picker (Picture, then timeline lanes by name), lane rows that play, and the Preview moving a lane. Labs `labs.pictureModulation`.
Target: no board. Judged against the EP-2 Modulation dialog as it is, docs/spec/ux-guidelines.md, the previous review planning/reports/UIREVIEW-R14-modulation-video-b.md and CURRENT-RULES (Music Video naming, honest UI, tokens, help text out of the way, all-themes gate, taskbar-safe).

## Evidence read (Read myself)
- planning/app/shots/r14-modulation-video-mirage-1366x768.png, -mirage-150-1366x768.png, -light-1440x900.png, -hc-1366x768.png, -hc-1440x900.png, -hc-150-1440x900.png, -state-empty-light-1366x768.png
- Preview canvas pair: r14-modulation-video-lane-frameA-1366x768.png, -lane-frameB-1366x768.png, -control-frameB-1366x768.png
- Harness JSON r14-modulation-video-1366x768.json (passAll; Apply to options, lane-row "why": null, Tab walk, Ctrl K focus target `mod-picture-add`, Preview block-mean drop lane `[96,97,0,0,96,97,…]` vs control all 0)
- Builder report planning/reports/R14-modulation-video-c.md; parent task text (git show 3e08f8fa4:planning/CODEX-TASK.md).
- No harness re-run: every theme × 100/150 % × both sizes and the Preview pair were already shot by the builder.

## Previous review findings (R14-modulation-video-b) — status
| # | Finding | Now |
|---|---|---|
| 1 | Picture rows not grouped, label after content (medium) | fixed: divider + "Modulate picture" heading first, then rows, Apply to, Add |
| 2 | States not shot (medium) | fixed: state-off / state-follower / state-empty shots in 3 themes × 2 scales × 2 sizes |
| 3 | Internal id "Layer p1" | fixed: "Main · Size" (timeline name) |
| 4 | Ctrl K lands unfocused | fixed: focuses the picture picker, scrolled into view (see #2 below for the new target) |

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | "Apply to" placement/look | A control that only sets the target of the NEXT Add reads as part of the Add action (ux-guidelines: group a control with what it affects; look-alike controls must not differ in behaviour) | Full-width "Apply to [Picture]" select sits directly under the existing rows, same full-width look as the "Add [Add a picture setting…]" select below it. Directly under "Main · Size" it reads as a setting of the rows above (a person may switch it to "Main" expecting "Picture · Opacity" to move to Main — nothing happens to existing rows). Two identical full-width selects, one a persistent setting, one an action picker | Target picker visually detached from Add, ambiguous scope | **medium** |
| 2 | Keyboard entry from Ctrl K "Modulate picture…" | Lands on the first control of the add flow (target before setting, same as visual order) | Focus goes to `mod-picture-add` (the Add picker), past Apply to; harness Tab walk covers Depth → Response → Remove only, not Apply to → Add | Keyboard user skips the target choice | low |
| 3 | HC 1366x768 100 % dialog fields | HC: white field borders as in hc-1440x900 and hc-150 | In r14-modulation-video-hc-1366x768.png the dialog selects/Apply to look like Mirage (no visible white border), while the top bar shows HC borders; hc-1440x900 (100 %) shows white borders | Possibly a downscaled/early shot; needs a re-shoot to confirm | low |
| 4 | "Remove" in picture rows, HC | Bordered button in HC | Plain text in all themes (same as EP-2 parameter rows) | Pre-existing EP-2 style | low (not this task) |
| 5 | 150 % dialog header | Type / Add modulator visible | Scrolled out at 150 % (outer body scrolls) | Pre-existing (noted in review b) | low (not this task) |
| 6 | "On" label next to an off LFO toggle | — | Same as EP-2 | Pre-existing | low (not this task) |

Passes (no difference): menu row File Edit View Media AI Tools Window Help in every shot; "Music Video studio" naming; dialog inside the window at both sizes and scales, no sideways scroll; Apply to lists Picture, Main, B-roll, B-roll 2, B-roll 3 (names as in the timeline track headers, internal p1… never shown); lane row "Main · Size" uses the same Depth | Response | Remove layout as Picture rows; no single-layer notice on lane rows (JSON why: null); shared Select/Slider/Button, no raw colours; no new hint text (help-text rule ok); Light and HC 150 % readable with visible field borders; empty state "Choose a picture setting…" shows Apply to before it. Preview pair: frame A vs B with the lane binding — only the top-left (Main) cell fades to the black scene colour, the other three lanes unchanged; control frame B unchanged — honest, matches the help text limit (lane moves inside its cell over the scene colour).

## UX table
| Aspect | Finding | Severity |
|---|---|---|
| Duplicate controls | None: Apply to is one picker per card; Add is the existing picker | ok |
| Look-alike controls with different behaviour | Apply to (persistent target) and Add (one-shot action picker) are identical full-width selects stacked on top of each other (#1) | medium |
| Priority tier | Secondary/advanced inside the Modulation dialog, Labs-gated — reasonable; it adds one 50 px row per card, which at 1366x768 100 % pushes the next card header to the dialog's bottom edge (acceptable, the list scrolls) | ok |
| Label clarity | "Apply to" alone does not say it applies to the next added setting (#1); lane names Main / B-roll match the timeline headers — clearer than "Lane 1 · Main" from the parent task text (builder's choice accepted) | medium (#1) |
| Next step obvious | Order top-to-bottom is target then setting, but the target's scope is unclear because it is not visually tied to Add (#1) | medium (#1) |
| 1366x768 usability | Fits, no clipping; one extra scroll step per card | ok |
| Keyboard / focus order | DOM order Apply to → Add (harness group-order check); Ctrl K lands on Add, past Apply to (#2) | low |
| Honest UI | Lane rows play in Preview (pair verified) and export (builder's real-FFmpeg test); notice only for non-drawn layers | ok |

## Codex decision
- Only #1 is medium → FAIL; one fix task with #1 and #2, #3 (re-shoot/verify). #4–#6 are pre-existing EP-2 dialog items, not put in the fix task.
- Suggested fix for #1 (fixer decides the exact form within the shared components): put the target and the setting on ONE line as one add action, e.g. "Add [Choose a picture setting…] to [Picture ▾]" or label "Add to" + target select beside the setting select, so the target clearly belongs to Add and not to the rows above. Keep target-before-setting focus order or make DOM order match the new visual order.

## Follow-ups
- planning/queue/0200a4bb1a-FIX-R14-modulation-video-c-review.md (new). No second UIREVIEW (review-loop cap).

Manager: SIGNOFF line after the fix lands.
