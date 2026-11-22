# UIREVIEW-R12b-snapshots: mixer Snapshots menu (independent review)

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 3 medium, 2 low) -> one fix task `planning/queue/3712f1a-FIX-R12b-snapshots-review.md` + review `3712f1b`.

## Journey status
Music Studio mixing journey unchanged and working: save, compare, recall (export after recall = baseline exactly, L -15.0519 / R -15.0517 dBFS), one-step undo, mix A/B, template save/apply all PASS in the harness at both sizes. The findings below are layout/placement only; no data or audio problem.

## Scope note
The menu was already polished once after R12b-snapshots (b74eb3a77 FIX-R12b-combined cp3: shared secondary-button opener, popover elevation, opens below the header, focus into the panel; 0db6fcf29 POLISH-R12b-combined: strip ⋯ "Snapshot A/B"). This review judges the current develop state (a0a412543). No board exists; reference = docs/spec/ux-guidelines.md and the other mixer menus (Views, mixer ⋯).

## Harness (real output, this session)
`planning/hw.ps1 check planning/app/checks/mixer-snapshots.mjs 1366x768` and `... 1440x900`: **24/25 PASS each, 1 FAIL each**:
```
FAIL S2 panel: popover shadow, opens below the whole mixer header, toasts layered above it {... "panelTop":458,"headerBottom":460,"panelZ":200,"toastZ":300,"inWindow":true}
FAILED 1366x768 ...
FAILED 1440x900 ...
```
At b74eb3a77 the same check recorded `panelTop 456 / headerBottom 456` (pass). The mixer header has since grown 4 px, the panel only 2 px: regression (low visually, but the check is red).

Shots read (Read tool): `mixer-snapshots-mirage-1366x768.png`, `mixer-snapshots-many-light-1366x768.png`, `mixer-snapshots-many-hc-1366x768.png`, `mixer-snapshots-tab-1366x768.png`, `mixer-snapshots-many-mirage-1440x900.png`, `mixer-snapshots-light-1440x900.png` (all in planning/app/shots/, regenerated this session; 7 themes x 2 sizes + many x 7 themes x 2 sizes + tab shots exist).

## Difference table (element | expectation | app | severity / fix)
| element | expectation (ux-guidelines + Views/⋯ menus) | app | severity |
|---|---|---|---|
| Opener "Snapshots ▾" | button chrome like "Views ▾" | shared secondary button, same height as Views (S1 PASS) | ok |
| Panel, few snapshots (1366 + 1440, all themes) | opaque popover, left-aligned rows, readable table | opaque in 7 themes, rows on one line, Compare table readable in light/hc/mirage | ok |
| Panel with 8 snapshots, 1366x768 (Activity open, opener at y≈442) | popover stays clear of global chrome, scrolls inside the room it has | flips ABOVE and covers the menu row + top bar (Help, Lock, profile, Ctrl K, bell hidden); top edge at y≈8, scrollbar arrow clipped | **medium** |
| Panel with 8 snapshots, 1440x900 | bottom stays above the status bar | opens below and runs to the window bottom; the last row (Mix 4) is drawn through the status bar text (garbled) | **medium** |
| Rows when the panel scrolls (both sizes, all themes) | one row per snapshot, like the no-scroll state the builder fixed | scrollbar takes width: "Remove" wraps onto its own line for every snapshot; "Save as template" wraps under the Name field | **medium** |
| Panel top vs mixer header (S2) | at/below header bottom | 2 px over the header (458 vs 460) | low (check red) |
| "Mix" label before A/B | same label style as "Name" | smaller/muted ("Mix" ~11 px vs "Name" 14 px) | low |
| Tooltips (A, Save as template) | short, inside the window | "Keep this mix as B and switch to mix A", "Keep this mix in your profile to use in other projects": clear, inside window | ok |
| Templates section empty state | honest text | "No mix templates yet." | ok |

## Usability verdict (checkpoint 2)
- **Snapshots opener discoverability**: resolved since the first build — it is now a real secondary button "Snapshots ▾" beside "Views ▾", no longer plain text next to "...". PASS. (The mixer "Mixer ···" title menu is outside this task.)
- **Per-strip A/B place on the strip**: resolved — the strip ⋯ menu now has a "Snapshot A/B" row (`snapshotPanel.tsx:68`, `data-testid="mixer-strip-snapshot-ab"`), and the Snapshots menu keeps the selected-strip A/B. No extra on-strip button needed (Secondary tier; strips are narrow). PASS.
- **Keyboard**: Enter on the opener opens the panel and focus moves into it; Tab walk B → Name → Save mix → Save as template → Recall → Compare → Update → Rename → Remove → next Recall, every stop with a visible ring (harness check PASS, `mixer-snapshots-tab-1366x768.png`). Active mix button (A) is skipped because it is the current mix. PASS.
- **Panel height with many snapshots**: FAIL — scrolls (70vh), but the inner 70vh cap ignores the room DetailsMenu computes, so the panel either covers the global menu row/top bar (flipped above) or runs over the status bar; and with the scrollbar every row wraps.
- Command registry: `music.mixAb` "Switch mix A/B" in Ctrl K (secondary tier). OK.
- Owner rules: menu row intact when panel closed; no dead controls; tokens only (`.mixsnap*`). OK.

## Fix task
`planning/queue/3712f1a-FIX-R12b-snapshots-review.md` (the three medium items + the S2 regression + the label), followed by `planning/queue/3712f1b-UIREVIEW-R12b-snapshots-fix.md`. Review-loop cap: this is the one fix round.

## Not changed
No product code changed in this task. Shots regenerated by the harness only.

## Manager: note
The dirty working tree on entry (many planning/app/shots, planning/reports, docs/HEALTH.md, planning/CODEX-*.md) is not from this task and was not committed.
