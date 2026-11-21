# UIREVIEW-3715c1b: hardware insert ping row (shared-mode icon, tooltip, rate warning)

Agent: claude-opus (independent reviewer; did not build 3715c1a/3715c1b)
Result: done
Verdict: **FAIL** (2 medium, 4 low; no high)
Journey status: Music Studio › mixer › hardware insert unchanged; the warning works (harness 9/9 at 1366x768 and 1440x900). The FAIL is about the glyph's meaning and its hit target, not function.

## Target
No board for this row. Judged against docs/spec/ux-guidelines.md, docs/design-system/README.md + PATTERNS.md + inventory/visual-identity.md, the existing editor shot docs/help/music/images/hardware-insert.png, ADDENDUM-UX-DESIGN-PHILOSOPHY and CURRENT-RULES (help-text rule, all-themes rule, taskbar-safe).

## Evidence (all Read by the reviewer)
- planning/app/shots/hw-insert-shared-warning-{mirage,light,hc}-1366x768.png (from 3715c1b)
- planning/app/shots/hw-insert-shared-warning-{mirage,light,hc}-1440x900.png (new, taken in this review)
- docs/help/music/images/hardware-insert.png (reference editor, no icon, "Not measured" state)

1440x900 run (real output): `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1440x900` → `"passAll": true`, 9 PASS lines incl. "mirage/light/hc: icon focused, tooltip visible in view".

Not shot: 150 % scale. The check script takes only a size argument (no scale option), so wrap at 150 % is **untested** (see D5).

## Difference table

| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| D1 | Shared-mode icon glyph | A warning glyph (one meaning per glyph; never colour-only signalling, visual-identity.md "State overlays") | `Icon name="help"` ("?") in `ui-hint ui-tone-warn` (InsertEditor.tsx:458-459). The same editor shows a real help "?" button next to "Custom settings" 200 px above | The only thing that says "warning" is the amber colour; it reads as a second help button. In Light the amber "?" on grey is faint. The icon set has no warning glyph (icons.tsx has no warn/alert/info) | **medium** |
| D2 | Icon hit target | ≥ `--hit-target-min` (24 px, design-system README rule 7) for a focusable control | Focus box about 19-20 x 22 px at 1366x768 and 1440x900 (all themes); the Ping button beside it is about 30 px tall | Below the 24 px minimum | **medium** |
| D3 | Tooltip placement | Tooltip does not cover the message it explains | On focus/hover the tooltip opens below the icon, right over the amber "Measured at 44.1 kHz; the device runs at 48 kHz" line and the Send/Return level dB readouts (all themes, both sizes) | Transient (focus/hover only), but the two warnings cannot be read together | low |
| D4 | Rate warning presentation | Design-system README: a limitation or warning uses `Notice`, never a raw sentence | Raw amber two-line sentence under Ping (same pattern as the existing "Not compensated: press Ping…" line in hardware-insert.png) | Older pattern, kept consistent with the existing editor; wraps cleanly inside the editor column at 1366x768 and 1440x900 | low |
| D5 | 150 % scale evidence | Wrap inside the editor at 1366x768 and 150 % (task UX check) | Not shot: the check script has no scale option | Evidence gap, untested | low (evidence) |
| D6 | Warn text contrast, Light | ≥ 4.5:1 body text | Amber `ui-tone-warn` text on the light grey insert panel looks close to the limit by eye (not measured) | Same token as the existing "Not compensated" line; check it with a measured contrast | low |

## Passed checks
- Tooltip readable in Mirage, Light and HC at both sizes; inside the editor and the work area (harness `inView: true`).
- Keyboard focus visible: pink focus ring on the icon in all three themes.
- No layout shift: the icon is shorter than Ping, so the Ping row keeps its height. The readout sits on its own line above Ping because the measured readout ("812 samples (18.4 ms at 44.1 kHz)") is long. That is not caused by the icon.
- Help-text rule: no long hint line. The tooltip holds the explanation; the rate line is a status/error message.
- Accessible name: aria-label = tooltip text, `role="img"`, `tabIndex 0` (harness).
- Shared library: shared `Tooltip` + `Icon`; no raw colours seen.

## Decisions
- D1 needs a new glyph in the shared icon set (`components/icons.tsx`), outside 3715c1b's Owns. Adding one icon to the existing set is a small compliant library addition (CURRENT-RULES "if a control is missing, add it to the library first"), not a new pattern. The fix task owns it.
- D3, D4, D6 are low, but they are cheap and in the same row, so the fix task includes them. D4 stays a styled status line (moving to `Notice` would change the editor's existing "Not compensated" pattern too; keep consistency, record only).

## Follow-ups
- planning/queue/3715c1b1a-FIX-3715c1b-review.md (fix D1, D2, D3, D5, D6), followed by review 3715c1b1b-UIREVIEW-3715c1b1a.

## Manager
SIGNOFF not requested (FAIL).
