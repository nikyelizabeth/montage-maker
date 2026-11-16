# R12b3 UIREVIEW — Offline processes inspector group (R12b2)
Agent: Claude (independent reviewer; did not build R12b2)
Result: done
Verdict: **FAIL** (2 medium, 3 low; fix task queued)

Evidence read (all 1366x768): planning/app/shots/r12b2-offline-{heading-mirage,mirage,light,hc,edited-mirage}-1366x768.png. Code spot check: ClipOfflineControls.tsx (rows use ui-inspector-row / inspector-actions, `Button` with aria-labels; grep of src/shared/commands.ts finds no offline entry). No product code changed. Studio/Hardware/Gray/Pink themes and 1440x900 not shot (not needed to reach the verdict; the fix task re-shoots them).

## Table 1: elements
| Element | Expectation (ux-guidelines, sibling group) | App | Difference | Severity |
|---|---|---|---|---|
| Step row layout (mirage, light, hc, edited) | One compact row: enable switch, name, value field with inline label, move/remove | Switch + name wrap; "Peak (dB)" / "Length (s)" label stacked above its field in a narrow column; the Up/Down/Remove buttons sit beside, so each step takes ~100 px and the rows are not aligned (field x differs between step 1 and 2) | Cramped, ragged, hard to scan | medium |
| Visible area with Activity open (mirage, heading) | Group heading and steps readable together | Lower panel shows ~2 rows; "Offline processes" heading and the steps are never on screen together (heading shot shows heading + Add process only, step 1 cut mid-row) | Needs scrolling for a basic task; the Activity panel eats the height | medium |
| Up / Down / Remove | Row actions are quiet (icon or small tertiary), primary actions (Add process, Apply) stronger | Three full-size text buttons, same weight as Add process / Apply | Visual noise; weight hierarchy lost | low |
| Disabled Up/Down | Clearly disabled | Light and HC: the disabled state is readable but only slightly lighter than enabled in HC | Contrast between enabled/disabled weak in HC | low |
| Edited shot (Activity closed) | Same group, more room | Reads fine: heading, Process select + Add process, two steps, Apply processes / Reset, next group "Pitch correction" starts below | Consistent with siblings; no defect | none |
| Themes Mirage / Light / HC | Readable, focus visible | All text legible; switches, borders and the pink accent visible in each | none | none |

## Table 2: UX philosophy checks
| Check | Result |
|---|---|
| Priority tier | Secondary (inspector, contextual): fine. Group is collapsible (triangle), good. |
| Duplicates | None found; Process select + "Add process" is the only add path. |
| Labels | "Process" label sits above the select with the button beside it, while step fields use above-field labels in a different column width: inconsistent with the "Stretch & pitch" sibling. Wording is clear. |
| Keyboard / focus | Buttons carry aria-labels ("Move process 2 up"). Focus rings not visible in any shot (none was captured); fix task must capture one focus state. |
| Registry / Ctrl K | **Missing**: no command for "Offline processes" (cp2 of R12b2 skipped, outside its Owns). Owner rule: every feature must be reachable through the shared command registry. Counted medium-low: the feature is reachable via the inspector. |
| 1366x768 usability | Below par (see Table 1, rows 1-2). |
| All themes | Mirage, Light, HC readable; Studio, Hardware, Gray, Pink not yet shot (all-themes gate: fix task must shoot them). |

## Findings to fix (one task)
1. Step rows: single aligned grid (switch+name | labelled field | actions), field label inline or fixed-width so all rows align.
2. Make the group usable with Activity open (sticky group heading, or compact rows so ≥3 steps + heading fit at 1366x768).
3. Demote Up/Down/Remove (icon/tertiary buttons with the existing aria-labels and tooltips).
4. Command-registry access: "Offline processes" entries (Add process / Apply processes) in src/shared/commands.ts + menu model so Ctrl K finds them.
5. Re-shoot at 1366x768 and 1440x900 in all themes incl. a keyboard-focus state.

Follow-up: planning/queue/R12b3a-FIX-offline-processing-ui.md (Status: ready, Lane A because it needs shared command files; overlap check required). Per the review-loop cap, no second review round unless a blocking/major defect remains.

Deviations: queue-b was named in the task but the registry files are lane-A-owned paths, so the fix is queued in planning/queue (lane A). Manager: delete none.
