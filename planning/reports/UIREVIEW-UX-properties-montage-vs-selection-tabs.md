# UIREVIEW-UX-properties-montage-vs-selection-tabs

Agent: Claude
Result: done
Verdict: **FAIL** (2 medium, 3 low)
Reviewed: all 6 shots in planning/reports/UX-properties-montage-vs-selection-tabs/ (read as images) + builder report. Not run: live app (shots only). No concept board exists; judged against CURRENT-RULES + owner wording of 2026-11-10 22:01.

## What works (keep)
- Montage | Selection switcher is a clear, single, left-aligned segmented control; active state is obvious in Mirage and Light.
- Headers carry an icon + label ("Montage: props-mode", "Clip: photo01.png", "2 clips"), so whole-video vs item is unambiguous.
- Empty Selection state: short line + "Show Montage properties" button; discoverable, no dead end.
- Selecting a clip auto-switches to Selection (shots 2/3), deselect returns to Montage (harness).
- Montage summary (Name/Format/Length/Scenes/Tracks) is honest and compact.

## Difference table
| # | Element | Expected | App | Severity |
|---|---------|----------|-----|----------|
| 1 | Montage summary paragraph "Whole-video settings live in the sections below ... Rename the project from the title bar. Export opens the existing export settings." | CURRENT-RULES (owner 2026-11-08 02:29): no explanation paragraphs in the working UI; hints go behind a "?" popover/tooltip or first-use only | 4-line permanent explanatory paragraph under the summary table in Montage (both themes) | **medium** |
| 2 | Theme coverage | All-themes gate (owner 2026-11-09 15:03): screenshot review in EVERY theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) | Only Mirage + Light shot; selection-one/multi/montage not shot in Light; Studio/Hardware/Gray/Pink/HC missing, so contrast of the new switcher/empty state is unverified | **medium** |
| 3 | Scope chip next to search ("Montage" / "Clip") | One clear signal of scope | Duplicates the header and the active tab; reads as a button (it looks clickable, small grey pill) | low |
| 4 | Ctrl+1 / Ctrl+2 | Discoverable | No visible hint on the tabs; no tooltip shown in any shot; not confirmed registered in Ctrl K / Shortcuts list | low |
| 5 | Multi-select "Mixed" honesty | Mixed values still labelled | Shot shows "2 clips" with identical values (4 s); no shot with differing values, so "Mixed" is untested visually | low |
| 6 | Music Video double title (builder deviation) | No stacked duplicate headers | CombinedInspectorCard stays under the Selection header (not shot) | low (deferred, shot needed) |

## Verdict
FAIL on #1 and #2 (medium). Everything else is low and is folded into the one fix task. One fix round only (review-loop cap): further differences go to queue-hold.

## Follow-ups queued
- planning/queue-b/UX-properties-montage-vs-selection-tabs1a-FIX-UIREVIEW-UX-properties-montage-vs-selection-tabs.md
- planning/queue-b/UX-properties-montage-vs-selection-tabs1b-UIREVIEW-FIX-UX-properties-montage-vs-selection-tabs.md (re-review)

## Deviations
- Shots only; did not launch the app (reviewer owns no product code, hardware lock avoided).
