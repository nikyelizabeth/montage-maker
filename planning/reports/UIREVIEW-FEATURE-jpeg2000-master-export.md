# UIREVIEW-FEATURE-jpeg2000-master-export (3514mb1)

Agent: claude-opus
Result: done
Verdict: **FAIL** (no high, 5 medium, 4 low). One fix task queued: `planning/queue/3514mb1a-FIX-UX-jpeg2000-master-export-review.md`, followed by the review `3514mb1b-UIREVIEW-...` (review-loop cap: one fix round).

## Journey status
Video journey, Export stage (private build): Export video › Advanced › "JPEG 2000 master" › options › Export works (builder's harness 14/14 + 10/10, real exports). No journey stage regressed. The findings below are clarity/consistency issues, not blockers to finishing an export.

## What was read (all images opened and looked at)
- Reference boards: `planning/designs/concept/ExportV1.png`, `ExportV2.png` (INDEX.md row "Export + render queue"). Neither has a JPEG 2000 option; they show the compact labelled-field grid (label above control: Format / Resolution / Quality / Colour / Encoder / Audio / File name).
- Existing Advanced view (same dialog, other format): `planning/app/shots/ux-export-video-advanced-mirage-1366x768.png` — the real pattern J2K must match ("Quality" label on one line, one select).
- App shots: `j2k-master-mirage-1366x768.png`, `j2k-master-hardware-1366x768.png`, `j2k-master-pink-1366x768.png`, `j2k-master-hc-1366x768.png`, `j2k-master-xyz-1366x768.png`, `j2k-master-light-1440x900.png`, `j2k-master-xyz-1440x900.png`. (Studio/gray: builder's script checked readability programmatically; the dialog surface is the same family as mirage/hardware/pink, which look near-identical here.)
- Not available: a shot of the **export result message** (the task's screen list includes it) and of the **Audio section's fixed PCM line**. Neither was shot by the builder's checks.

## Difference table (against the existing Advanced view + ux-guidelines)
| # | Element | Reference | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Option field labels | Existing Advanced view: "Quality" label on one line, select starts right after it; boards: labels above controls, aligned | "Bit depth" and "Picture files" wrap to two lines; select left edges are ragged (≈392 / 383 / 406 px at 1366) because each `.field` sizes its label column to its own text | Labels wrap and the three selects don't line up; looks unfinished next to the single Quality row (builder flagged it as open) | medium |
| 2 | Disabled controls under Cinema colour X′Y′Z′ | ux-guidelines: disabled state visibly distinct, with a one-line reason | `j2k-master-xyz-*`: Bit depth "12-bit" and Picture files ".j2c" selects look exactly like the enabled Colour select (same text colour, border, chevron) | User can't see that the two selects are locked; only the reason line below hints at it | medium |
| 3 | Segmented controls have no labels | Every option in the Advanced view / boards carries a label (Quality, Colour, …) | "Lossless / Visually lossless" and "Image sequence / MXF" sit unlabelled side by side; the "Quality" label that every other format shows disappears for J2K | Unclear what each pair chooses (quality vs. how it is saved); two look-alike pink toggles next to each other read as one control | medium |
| 4 | Estimate chip | Owner 2026-11-08: estimate visible and honest | "≈ 88.2 MB · up to 3 s" is the same for every J2K option (main `estimate.ts` ignores `request.j2k`, builder's own follow-up) | Visually lossless / 8-bit choices show a wrong (too high) size; estimate does not react to the options the user just changed | medium |
| 5 | Export result message + Audio PCM line | Task: review the result message; workflow "result names the folder/file" | No shot exists | Cannot be reviewed; must be shot (sequence → `<name>_j2k` folder named; MXF → `.mxf` named; Audio section with the fixed PCM 24-bit line) | medium (evidence gap) |
| 6 | Reason line wording | One-line reason | "Cinema colour (X′Y′Z′) is always 12-bit. Cinema colour (X′Y′Z′) needs the bare codestream (.j2c): a .jp2 header would label it as RGB." | Two sentences repeating the subject; fits one line at 1440 but wraps-close at 1366. Prefer one sentence, e.g. "Cinema colour (X′Y′Z′) always uses 12-bit .j2c files (a .jp2 header would label it RGB)." | low |
| 7 | Option rows layout | Boards: compact grid of short controls | Full-width selects (≈840 px) for 3–4 short values | Same as the existing Quality row, so consistent; acceptable. Could share one 2-column grid with the segmented controls | low |
| 8 | Format row vertical rhythm | Other rows single-height | J2K row has a two-line description, row height grows; radio aligns to the label | Fine, matches "Edit master (MOV)" row | low (no change) |
| 9 | Keyboard/focus | Tab order + visible focus ring | No keyboard walk shot | Not evidenced (segmented → selects → summary → Export) | low |

## UX check (owner philosophy 2026-11-08)
| Check | Result | Notes |
|---|---|---|
| Duplicate controls | ok | Quality list replaced by the J2K options, not shown twice |
| Look-alike buttons with different behaviour | **issue** (#3) | Two adjacent pink segmented pairs, unlabelled; also same look as the Normal/Advanced toggle (shared component, acceptable once labelled) |
| Control in wrong priority tier | ok | Advanced only; Normal view has no J2K (builder's check) |
| Labels: "JPEG 2000 master", never "DCP"/"DCI-compliant" | ok | Format row says "JPEG 2000 master"; colour option "Cinema colour X′Y′Z′ (from Rec.709)"; no DCP anywhere in the shots |
| Disabled combinations with one-line reason | **partial** (#2, #6) | Reason exists, but the disabled state is not visible and the reason is two sentences |
| Next step obvious | ok | Export button bottom right; "Before you export: No problems found." |
| Small window 1366x768 | ok | Everything fits without scrolling, nothing clipped, footer visible |
| Keyboard/focus | untested (#9) | |
| Every theme readable | ok | mirage, hardware, pink, hc, light read; hc borders visible on segmented and selects; light contrast fine |
| Standing rules: menu row, AI button, estimate chip, Music Video naming | ok | Menu row File…Help present; AI button top right; estimate chip present in the footer (honesty issue #4); studio says "Video studio" |
| Honest UI | **issue** (#4) | estimate ignores options |

## Decisions
- Verdict FAIL because of 5 medium items (#1–#5); none is high (export works, words are correct, all themes readable).
- Fix task Owns = parent's Owns plus `src/main/estimate.ts` (J2K options pass-through only) for #4: the safest minimal place; the parent report already named it as the follow-up.

## Commits
- this report + fix task (see CODEX-LOG line).

Manager: delete — none.
