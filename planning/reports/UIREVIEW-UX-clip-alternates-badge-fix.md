# UIREVIEW-UX-clip-alternates-badge-fix
Agent: claude
Result: done
Verdict: PASS (one low gap recorded)

Reviewed independently from the shots written by `planning/app/checks/ux-clip-alternates-badge.mjs` (builder report: FIX-UX-clip-alternates-badge-review.md). I Read these images myself: mirage selected, light unselected, hc selected, rows-s. No product code changed; I did not re-run the harness.

## Visual table
| Element | Expected (task) | App | Severity |
|---|---|---|---|
| Count chip `n▤` over filmstrip, mirage (selected) | visible over thumbnails | Blue chip at the clip's left on the Main row, drawn above the thumbnails | none |
| Same, light (unselected) | visible | Chip visible at the left of Main row; unselected clips are fine | none |
| Same, high contrast (selected) | visible | Chip visible, readable against the filmstrip | none |
| Stacked edges at clip end | visible, clear of trim grip | White outlined edges sit just left of the trim grip at x~1333 in mirage and hc; in light (unselected) they sit at the clip end | none |
| Title label vs chip | label moves right, no clash | Clip label stays in place, no overlap with the chip | none |
| Edge-only path for rows 8-14 px (short rows) | shown at default Quick row size | Not evidenced: the rows-s shot has the same row height as L (the S button did not change it, as the builder admitted) | low |

## Music cycle command
Registered as `timeline.musicAltNext` / `timeline.musicAltPrev` (Ctrl K "Next/Previous music alternate"). Alt+] / Alt+[ route to the music piece when no clip is selected. The builder's test covers one undo step and no re-added stacked take (clipAlternates 7/7, full suite 0 fail, harness 10/10). The command id deviates from `music.alt*` for a recorded reason (studioNav.test.ts reserves `music.`). I accept it. Not seen by me in-app: the music cycle itself.

## UX table
| Check | Result |
|---|---|
| Duplicate controls | none added; one registry command per action |
| Priority tier | chip and edges are passive indicators; actions stay in Secondary (inspector, Alt+]) |
| Command registry / Ctrl K / shortcut | yes |
| Small window (1366x768) | chip and edges visible, nothing clipped |
| Themes | mirage, light, hc reviewed; studio, hardware, gray, pink shots exist but I did not Read them |

## Result
No high or medium differences. Review-loop cap respected. The low gap (short-row edge-only path has no app evidence) goes to queue-hold as a note, not a fix task.

Follow-ups: none queued (low only; recorded here).
