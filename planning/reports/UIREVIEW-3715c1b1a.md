# UIREVIEW-3715c1b1a: hardware insert ping row (second review of 3715c1b)

Agent: claude-opus (independent reviewer; did not build 3715c1b1a / 3715c1b1aa)
Result: done
Verdict: **PASS** (D1-D6 resolved; one new low difference N1 → queue-hold polish)

## Journey status
Music Studio › mixer › Effects on <track> › Hardware insert: unchanged in function; the shared-mode warning now reads as a warning, meets the hit target, no longer hides the rate warning, and warn text passes 4.5:1 in all five themes checked. No journey stage regressed.

## Target
No board. Judged against UIREVIEW-3715c1b D1-D6, docs/spec/ux-guidelines.md, docs/design-system/README.md (+ PATTERNS.md, inventory/visual-identity.md), CURRENT-RULES (help-text, all-themes, taskbar-safe).

## Evidence (all Read by the reviewer)
- planning/app/shots/hw-insert-shared-warning-{mirage,light,hc,gray,pink}-1366x768.png (from 3715c1b1aa)
- planning/app/shots/hw-insert-shared-warning-{mirage,light,hc}-1366x768-150.png (from 3715c1b1a/aa)
- Old 3715c1b comparison: the pre-fix planning/app/shots/hw-insert-shared-warning-light-1440x900.png (help "?" glyph, tooltip below covering "Measured at 44.1 kHz…") was Read before re-shooting.
- Re-run in this review (post-fix 1440x900 was missing): `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1440x900` → `"passAll": true`, 5 themes. Key lines (verbatim):
```
PASS mirage: icon focus box >= 24x24 (hit target) {"l":529.1,"t":457,"r":553.1,"b":481,"w":24,"h":24}
PASS mirage: Ping row height unchanged by the icon {"with":105.4,"without":105.4}
PASS mirage: tooltip does not cover the rate warning {"tip":{"l":529.1,"t":430.2,"r":946.6,"b":457,...},"warning":{"l":472,"t":487.1,...}}
PASS mirage: warn text contrast >= 4.5:1 "4.59:1 ..."
PASS light: warn text contrast >= 4.5:1 "5.23:1 ..."
PASS hc: warn text contrast >= 4.5:1 "5.18:1 ..."
PASS gray: warn text contrast >= 4.5:1 "4.61:1 ..."
PASS pink: warn text contrast >= 4.5:1 "5.59:1 ..."
PASS 5 theme shots
```
  New shots: hw-insert-shared-warning-{mirage,light,hc,gray,pink}-1440x900.png (mirage/light/hc replace the pre-fix ones from the first review).
- Builder harness quotes: 3715c1b1a 1366x768 100 % and 150 % `"passAll": true` (18 PASS each); 3715c1b1aa 1366x768 100 % passAll true (5 themes), 150 % passAll true (3 themes).

## Difference table (D1-D6 from UIREVIEW-3715c1b)

| # | element | expected | app | status | severity |
|---|---|---|---|---|---|
| D1 | Shared-mode glyph | warning glyph, not help | amber triangle "!" (`warning` icon added to the shared set); clearly distinct from the "Custom settings ?" help button in all 5 themes at 100 % and 150 % | fixed | — |
| D2 | Hit target | ≥ 24 px | 24 x 24 at 1366x768, 1366x768@150 and 1440x900; Ping row 105.4 with = without | fixed | — |
| D3 | Tooltip vs rate warning | tooltip does not cover the warning | tooltip opens above the icon (bottom 457 = icon top 457; warning starts at 487.1); both readable together in every shot | fixed (see N1) | — |
| D4 | Rate warning presentation | `Notice` vs raw sentence | unchanged styled status line, consistent with the existing "Not compensated" line | accepted (reviewer decision in round 1) | low, closed |
| D5 | 150 % evidence | wrap inside editor at 150 % | shot in Mirage/Light/HC: warning wraps on two lines inside the editor, nothing clipped | fixed (Gray/Pink only at 100 %, both sizes; minor gap) | — |
| D6 | Warn text contrast | ≥ 4.5:1 every theme | `--state-warning-text`: Mirage 4.59, Light 5.23, HC 5.18, Gray 4.61, Pink 5.59 (measured, both sizes) | fixed | — |

## New differences

| # | element | expected | app | severity |
|---|---|---|---|---|
| N1 | Tooltip above the icon | tooltip does not hide other information | while open (hover/focus only) it covers the tail of the round-trip readout ("812 sampl…" instead of "812 samples (18.4 ms at 44.1 kHz)") and the tops of the Send/Return level knobs and their labels; all themes, both sizes, 150 % | low (transient; the value it hides is the one the tooltip talks about) |

## Passed UX checks
- Reads as a warning, not help (D1). Hit target 24 px (D2). Tooltip does not hide the rate warning (D3).
- Warn text readable in every theme checked (Mirage, Light, HC, Gray, Pink); Light warn text is a dark amber that still reads as a warning; Gray a pale amber.
- Keyboard focus visible: pink focus ring around the icon box in all themes.
- No Ping row growth (harness, all themes, both sizes, 150 %).
- Taskbar-safe: tooltip `inView: true`, inside the editor.
- Help-text rule: explanation only in the tooltip; no hint line added.
- Shared library: shared `Icon`/`Tooltip`; new token, no raw colours.
- Not checked: Studio and Hardware themes in the app (covered only by the unit contrast test per 3715c1b1aa).

## Decisions
- PASS: all medium findings fixed, N1 is low and transient. Per the review-loop cap, N1 goes to ONE queue-hold polish file, not to planning/queue.
- 1440x900 mirage/light/hc shots were refreshed (they were the pre-fix evidence from round 1); committed as current evidence.

## Follow-ups
- planning/queue-hold/3715c1b1c-POLISH-hw-insert-tooltip-readout-overlap.md (N1, plus Gray/Pink 150 % shots).

## Manager
SIGNOFF requested (PASS). Manager writes the SIGNOFF line.
