# UIREVIEW-UX-preview-empty-background-right-click

Agent: Claude
Verdict: **FAIL (1 medium, 2 low)**
Result: done (review complete; fix task queued)

Reviewed independently: read the builder report and all 10 shots in `planning/app/shots/ux-preview-empty-bg/` (mirage + light menu, Add submenu, Split submenu, after-add, after-split, rename, Music Video). No product code changed. Compared against the owner wording (Add background ▸, Split background ▸, Rename background…) and the existing shared menu style.

## Difference table
| # | Element | Expected | App (shot) | Severity | Status |
|---|---|---|---|---|---|
| 1 | Add ▸ Image from library… | Enabled when the Library has an image (shot shows photo01.png in the Library panel) | Disabled, no hover reason visible, in both themes. The enabled path (populated Library submenu → pick → layer added) has no shot or harness check. Code (`PreviewPanels.tsx:568`) enables only for assets with kind image/gif and `src`; either the harness Library snapshot is empty or the gate is wrong. Untested positive path. | **medium** | Fix task queued |
| 2 | Rename background… (disabled) | Honest disabled reason (as for Gradient) | Greyed with no reason shown; the user cannot tell they must right-click on a background layer | low | In fix task |
| 3 | Gradient… disabled | Honest reason | Disabled; code gives a `BgSource` reason title (not visible in a still shot). Honest, acceptable | ok | none |
| 4 | Menu order / labels | Add background, Split background, Rename, then Add panel | Matches owner wording; Split list (2 vertical halves … Match panel layout) clear; no duplicate on-screen controls | ok | none |
| 5 | Panel context menu unchanged | PanelMenu.tsx / panelMenu.ts untouched | Builder reports locked hash `d69504c2…`; no panel-menu change visible in any shot | ok | none |
| 6 | Undoability | Ops undoable via command ops | Undo button becomes active after Add/Split (`Unsaved`); Undo itself not exercised in the harness | low | In fix task (one assert) |
| 7 | Themes | Readable in all themes | Mirage and light checked, text/contrast/hover fine. Other themes (Studio, Hardware, Gray, Pink, High contrast) not shot; this is a context menu using shared Menu tokens | low | Noted, shared Menu |
| 8 | After Split ▸ halves | Two layers named by half | "photo01.png · left half" + "Background 2 · right half" appear; right half black (empty), as expected for a new empty layer | ok | none |
| 9 | Music Video | Menu available when preview shows | Fixture has no music → no preview; not demonstrable. Builder disclosed | note | none |

## Fix task
`planning/queue-b/UX-preview-empty-background-right-click1a-FIX.md` (one round, per the review-loop cap).

Agent: Claude
