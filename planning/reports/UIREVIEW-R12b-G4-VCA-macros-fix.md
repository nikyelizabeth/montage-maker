# UIREVIEW-R12b-G4-VCA-macros-fix: final review of fix b93fc0efb (VCA panel, 1366 strip, keyboard)

Agent: claude-opus
Result: done (verdict PASS for findings #1-#5; one medium leftover + low polish sent to queue-hold)
Reviewed commit: b93fc0efb FIX-R12b-G4-VCA-macros-review

> Re-promotion note (2026-11-20, Agent: claude-opus): the runner promoted this task again after it was done. Checked: `git merge-base --is-ancestor` confirms fix b93fc0efb and final review 5e9882b3d are on HEAD; leftover file planning/queue-hold/3712c1bc-FIX-R12b-G4-VCA-spill-1366-polish.md exists. Review cap reached, so no new review or fix task. No code change. Result stays done.
> Second re-promotion (2026-11-20, Agent: claude-opus): promoted yet again. `git merge-base --is-ancestor` exit 0 for b93fc0efb and 5e9882b3d; queue-hold/3712c1bc still exists. Nothing new to review; no code change, no new task. The manager may want to stop the runner re-promoting this file.

## Verdict: PASS (with 1 medium leftover, not blocking)
All five findings from planning/reports/UIREVIEW-R12b-G4-VCA-macros.md are fixed in the shots. The VCA settings panel is now an opaque, bordered popover in every theme I opened, and the strip's dB/M/S/Spill/⋯ are visible at 1366x768 with Activity open. One new medium issue: at 1366x768 **in Spill state**, the Spill banner row pushes the board down, which clips the bottom of the VCA strip's Spill button and the ⋯ button (mixer-vca-spill-mirage-1366x768). You can still leave Spill with the visible "Show all" button or Esc, so this doesn't block. Per the review cap, it goes to queue-hold.

## Evidence read (images opened by the reviewer)
- Board: planning/designs/concept/MixerV2.png
- Menu: mixer-vca-menu-mirage-1366x768, mixer-vca-menu-mirage-1440x900, mixer-vca-menu-light-1366x768, mixer-vca-menu-hc-1440x900, mixer-vca-menu-pink-1440x900
- Strip: mixer-vca-strip-mirage-1366x768, mixer-vca-strip-hc-1366x768, mixer-vca-strip-light-1366x768, mixer-vca-strip-pink-1366x768, mixer-vca-strip-mirage-1440x900
- Spill: mixer-vca-spill-mirage-1366x768, mixer-vca-spill-mirage-1440x900
- Harness result: planning/app/shots/mixer-vca-1366x768.json (panel, strip-fit and keyboard probes), and the PASS lines quoted in planning/reports/FIX-R12b-G4-VCA-macros-review.md
- I didn't open the studio/hardware/gray shots. The harness's per-theme probe covers them (panel open, opaque, bordered and inside the window for all 7 themes).

## Findings #1-#5 (previous review)
| # | Finding | Status | Proof |
|---|---|---|---|
| 1 | VCA settings panel had no surface (transparent over strips) | **fixed** | menu-mirage-1366x768 / -1440x900, menu-light-1366x768, menu-hc-1440x900, menu-pink-1440x900: opaque theme panel with a 1px border; Members / Controlled by (full-width select) / Passes on / Fold / Remove VCA, all readable, inside the window |
| 2 | VCA dB/M/S/Spill/⋯ cut off at 1366x768 with Activity open | **fixed** (normal state) | strip-mirage/hc/light/pink-1366x768: "-13.9 dB" on one line, M S, Spill, ⋯ all inside the board. Harness `all:true` (board 147, fader 36). See new #12 for the Spill state |
| 3 | Disabled Fold to faders overlapped checkboxes, no visible reason | **fixed** | Its own row under Passes on, with "Nothing to fold" beside it (all menu shots) |
| 4 | Light 1366 menu shot showed only the tooltip; other themes unread | **fixed** | menu-light-1366x768 shows the open panel; pink read by me; 7-theme probe true |
| 5 | Keyboard walk unverified | **fixed** | Harness: Tab fader→M→S→Spill→⋯ with focus ring, ArrowUp/Down move fader (0.75→0.7583→0.7362), Enter on ⋯ opens, Esc closes with focus back on ⋯, Enter on Spill spills, Esc ends Spill. passAll at 1366x768 and 1440x900 |

## Difference table (current shots)
| # | Element | Board (MixerV2) | App | Difference | Severity |
|---|---|---|---|---|---|
| 6 | VCA placement | bottom VCA row + VCAs tab | dashed strip before Master | accepted Flexible deviation (manager decision) | low (accepted) |
| 7 | VCA dB readout | `-5.6` one line | "-13.9 dB" one line in the docked mixer | matches | — |
| 8 | "VCA" caption | none | shown at 1440, hidden when the board is under 220px | intentional, recorded by the builder | — |
| 9 | Panel placement at 1366 | n/a | opens above ⋯, covers the right end of the Activity card and the VCA strip itself | it's a popover; covering is expected. Placement comes from the shared DetailsMenu | low |
| 10 | VCA fader travel at 1366 (Activity open) | n/a | 36px fader; the cap is visible but the track is hard to see | usable (drag, arrows, dB), but coarse | low |
| 11 | HC ⋯ button border | — | no visible border until focused (strip-hc-1366x768) | already queued (3712ca cp3) | low (queued) |
| 12 | **Spill state at 1366x768** | n/a | the "Spill: VCA 1 / Show all" banner adds a row. The VCA strip's Spill button is cut at the bottom and ⋯ is half hidden (spill-mirage-1366x768). At 1440 everything fits | same class of defect as #2, in a state the strip-fit probe doesn't cover. Show all / Esc still reachable | **medium** |
| 13 | ⋯ title tooltip in the 1440 hc/pink menu shots | — | "VCA 1: members, parent, attributes, fold" shows under the panel over Add return/VCA | harness artefact (focus stays on ⋯ after Enter) | low |
| 14 | Track strips' dB/Read/M/S at 1366 | n/a | below the board (it scrolls) | builder decision (keep data, no squeeze); acceptable | low |

## UX table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | none | — |
| Look-alike buttons | Spill vs Read same style; Spill has a selected state (accent outline + strip outline) | low |
| Priority tier | fader/M/S/Spill on the strip, settings in ⋯: correct | — |
| Labels | "Nothing to fold" is short and honest; "Controlled by: No VCA (top level)" clear | — |
| Registry / Ctrl K | Add VCA / Add macro are registry commands; strip-local Spill/Fold fine | — |
| Small window | normal state fixed; Spill state clips the strip's lower controls (#12) | medium |
| Keyboard/focus | walk passes at both sizes | — |
| Honest UI | disabled Fold has a visible reason; nothing fake | — |
| Themes | mirage, light, hc, pink read by me; all 7 probed | — |

## Follow-up (review cap: last round)
- planning/queue-hold/3712c1bc-FIX-R12b-G4-VCA-spill-1366-polish.md: #12 (medium), plus low polish #9/#10. Placed in **queue-hold** (not queue), as the review cap says. The manager decides when it runs. No further UIREVIEW is queued.

## Checks run
None. This was a review of the committed shots and the harness JSON only. No product code changed, and no new shots taken.

## Dirty on entry (not mine, not committed)
docs/MAP.md and many planning/ files (AGENT-PROMPT, CODEX-LOG-C, CODEX-TASK-C, CODEX-TASK, CURRENT-RULES, MANAGER-DECISIONS, other checks and shots) were dirty on entry and left uncommitted.
