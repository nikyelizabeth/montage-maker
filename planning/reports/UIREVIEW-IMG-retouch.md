# UIREVIEW-IMG-retouch
Agent: Claude
Result: done
Verdict: PASS with medium findings (0 critical, 0 high, 3 medium, 3 low). One FIX task: `1500b22a-FIX-IMG-retouch-review`; re-review Id `1500b22b-UIREVIEW-IMG-retouch`.

Evidence read: `planning/app/shots/image-retouch-mirage-1366x768.png` (the only IMG-retouch shot; no mockup board exists for the Retouch tab, so the comparison is against sibling tabs, UX guidelines and CURRENT-RULES), `planning/reports/IMG-retouch.md`, `src/renderer/src/components/image/imageRetouchUi.tsx` (overlay + panel). I did not run the app.

## Difference table
| Element | Expected | App | Severity |
|---|---|---|---|
| Tab row (Crop/Adjust/Filter/Local/Retouch) | Fits the 300 px panel | At 1366x768 the "Retouch" tab runs to and past the panel edge (tab is flush with the window edge, label touching it) and the page shows a horizontal scrollbar at the bottom. Builder noted it, did not fix. | medium |
| Brush cursor | Cursor shows the brush footprint (size ring) for a size/hardness-driven tool | Overlay uses plain `cursor: crosshair`; no hover ring, so Size/Hardness/Strength have no on-picture preview until after the stroke (`imageRetouchUi.tsx:98`). Only clone/heal show a source ring. | medium |
| Clone/heal source ring | Circle matching brush size | SVG uses `viewBox 0 0 1 1` with `preserveAspectRatio="none"`, so on a non-square picture the ring and the in-progress stroke are stretched into an ellipse while the real brush is round (`:104-106`). Misleading source/footprint. | medium |
| Hint lines | Help behind "?" / tooltip, not permanent paragraphs (CURRENT-RULES "Help text stays out of the way") | Two permanent `ui-hint` lines (clone/heal, spot heal) | low |
| Undo | Same undo name/gesture as the rest of Image Studio | "Undo last stroke" button only, no Ctrl+Z; documented as Image Studio design (no stack history). Acceptable, discoverability low. | low |
| Panel order | Primary action first | Tool select, sliders, Undo, then stroke list: fine. "Off" tool state is not obvious as the way to stop painting. | low |

## Required confirmations
- Face-aware / generative / liquify controls: absent (tool list is clone, heal, spot heal, dodge, burn, blur, sharpen, smudge only). PASS.
- Originals not overwritten: strokes are additive `retouch` data on the quick-edit stack; the status line says "The original stays untouched; export makes a new file." Per the report, no new IO. PASS (by code/report; not re-run).
- Decoy deny: no new IPC channels, nothing added to exposed-commands.json (per report; a grep of ipc/preload/decoy files for "retouch" found nothing). PASS.
- Protected/error states: protected stills keep refusing plain export (existing path). The Retouch tab itself has no visible protected/error state; not shown in any shot. Untested, not a failure.

## Not verified
Only Mirage 1366x768 shot exists: other themes (all-themes gate), 1440x900, scales and desktops 2/3/4 are unshot. The FIX task includes them.

## Follow-up
- `planning/queue/1500b22a-FIX-IMG-retouch-review.md` (medium items + all-themes shots), then `1500b22b-UIREVIEW-IMG-retouch` (review-loop cap: this is the one fix round; remaining differences go to queue-hold).
