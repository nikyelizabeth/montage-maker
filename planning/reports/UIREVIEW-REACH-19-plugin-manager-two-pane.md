# UIREVIEW-REACH-19-plugin-manager-two-pane (after FIX review-2)
Agent: claude
Result: done
Verdict: **PASS with polish** (all FIX acceptance items met; remaining truncation goes to queue-hold per the review-loop cap)

Read: planning/designs/concept/PluginsV2.png and reach-19-plugin-manager-two-pane-{mirage,light,hc}-1366x768.png. I did not re-run the harness; the FIX report's harness numbers (passAll, 9 rows visible) were not re-verified by me. Product code untouched.

## Acceptance from the task
| check | result |
|---|---|
| Dense rows with status chips | PASS: all 9 rows visible, ~31 px each, `Quara...` chip in every theme |
| Selected detail at top with Status + Retry scan | PASS: Status "Quarantined" and Retry scan visible without scrolling |
| No horizontal scrollbars | PASS: none on list or side pane (content is clipped instead, see below) |
| Name left-aligned | PASS |
| Summary `N plug-ins · M problems` | PASS: `9 plug-ins · 9 problems` |
| Run plugins in Advanced tier, no duplicate controls | PASS: sits in the side pane under Scan |
| Themes readable (Mirage, Light, HC) | PASS: selection, focus ring and chips visible in all three |
| Menu row present | PASS |

## Difference table
| element | board | app | severity |
|---|---|---|---|
| Row action column | not shown as clipped | last column "Try again" is cut off at the list edge (`Try agai`) in all themes | medium |
| Status chip | full word `OK` | `Quara...` truncated; the full word is only in the detail pane | low |
| Name / Format cells | full names, `CLAP`/`VST3` | `Crashes On S...`, `NotAPlugin1.v...`, Format `V...` truncated although the Vendor/Type columns hold only "—" | low |
| Vendor/Type columns | populated | both are "—" for every row, taking width from Name/Status | low |
| Column widths | tuned per column | fixed table layout gives equal widths regardless of content | low |
| Selected-row actions | Retry scan and Run isolated side by side | Retry scan only; Run isolated absent | MISSING (dark with Re-scan all / Favourites / Latency / CLAP, 3614b192) |
| OK rows and stars | mixed healthy rows | all 9 rows Quarantined, so OK and star styling is not demonstrated | MISSING-with-reason (no MirageStubGain in this worktree, documented in the FIX report; accepted by manager decision) |
| Chains/presets and where-it-is-used panels | present | absent | MISSING by manager decision (3614b192) |
| Page vs dialog | full page | modal dialog | accepted Flexible-tier deviation (Tools › Plugins…) |
| Host studio | Music | Music Video (Music blanks, React #185) | not failed, per manager decision |

## Follow-up (queue-hold, polish only)
`planning/queue-hold/3614b191e-POLISH-REACH-19-plugin-manager-list-columns.md`: size columns to content (hide or collapse empty Vendor/Type, give the status chip and action column room, avoid clipping `Try again`). Per the review-loop cap no further FIX is queued.

## Entry dirty (not committed)
Shared planning sync noise (planning/app/*, CODEX-*.md, CURRENT-RULES.md, AGENT-PROMPT.md). Only this report, the queue-hold file, and the CODEX-TASK Status line are mine.
