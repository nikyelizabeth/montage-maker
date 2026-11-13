# FIX-DAW-E9-review — Music Studio › Clip › Stretch & pitch (fix round for UIREVIEW-DAW-E9)

Agent: claude-opus · Date: 2026-11-12 · **Result: done**

## Journey status
Music Studio audio-clip editing journey (select clip → Clip tab → Stretch & pitch → Apply → stretched clip; Undo one step) still works end to end in the re-run check (`pass: true`). Behaviour (render, undo, cache, DSP) unchanged.

## What changed and why
- `src/renderer/src/components/music/ClipStretchControls.tsx`: the controls now sit in the shared collapsible inspector group (`InspectorGroup`, existing `.inspector-group` heading style) titled **Stretch & pitch**, open by default for the `audioClip` kind. Stretch, Pitch, Quality, **Apply stretch** and **Remove stretch** are on ONE wrapping shared `ui-inspector-row`, so the input and Apply sit side by side (M1) and Quality is content-width, not ~880 px (L2). "Reset" → **Remove stretch** (tooltip: "Remove the stretch and pitch change: play the original audio again (no render)"); testid `insp-clip-stretch-reset` kept (M2). The problem line uses the shared field error style `ui-hint ui-tone-error` instead of `muted` (L3). No CSS/token change.
- `docs/help/music/time-stretch.md`: names the Stretch & pitch group, "Remove stretch", alt text matches the new image. `docs/help/music/images/clip-stretch.png` re-copied from the new 1366x768 shot (M3).
- `planning/app/checks/daw-e9-stretch.mjs`: scrolls the group heading to the top of the lower-panel scroller and asserts ratio, pitch, quality, Apply, Remove stretch and summary boxes are all inside the scroller's visible rect; asserts heading + label; loops the 7 themes (same `data-skin/theme/contrast` switch as the G2 check), keyboard-focus shot on the ratio input, and a 1440x900 shot via a DevTools metrics override in the same run (M4).
- `docs/MAP.md` regenerated (`docs:map:check` reported stale after the new import). Deviation: MAP.md is not in the task's Owns, but CURRENT-RULES requires regenerating it after source changes; one-line diff.

## Findings table
| Finding | Fix | Shot | Status |
|---|---|---|---|
| M1 reachability 1366x768 | One row Stretch/Pitch/Quality/Apply/Remove; check asserts all inside lower panel (panel 576–716 px) | daw-e9-stretch.png | fixed |
| M2 grouping + labels | Shared InspectorGroup heading "Stretch & pitch"; "Remove stretch" | daw-e9-stretch.png | fixed |
| M3 help image | Re-copied; alt text updated | docs/help/music/images/clip-stretch.png | fixed |
| M4 all themes + 1440x900 | 7-theme loop, focus shot, 1440x900 in the check | daw-e9-stretch-<theme>-1366x768.png, -focus-mirage-1366x768.png, -mirage-1440x900.png | fixed |
| L2 Quality width | Content width in the row | daw-e9-stretch.png | fixed |
| L3 error tone | `ui-hint ui-tone-error` | (forced-error shot optional, not taken) | fixed |
| L1 mixed field layouts | Not in this round (manager decision) | — | deferred |
| L4 Ctrl K / L5 warp UI | 3580b | — | tracked |

## Per-theme review (I read all 8 shots + focus shot + help image)
| Theme | Labels readable | Disabled "Apply stretch" distinguishable | Notes |
|---|---|---|---|
| Mirage | yes | yes (opacity 0.4 vs Remove 1) | heading, row, summary all visible |
| Studio | yes | yes | |
| Hardware | yes | yes | |
| Light | yes | yes (grey text on light button vs dark Remove label) | |
| Gray | yes | yes | |
| Pink | yes | yes | |
| High contrast | yes | yes (dimmed with border kept) | |
| Mirage 1440x900 | yes | yes | group shown below Reverse/Consolidate/Bounce, all controls on one row |
Focus: ratio input `:focus-visible` true, outline `solid 2px`, pink ring visible in daw-e9-stretch-focus-mirage-1366x768.png.

## Checks (real output)
- `npm run typecheck` → `tsc --noEmit` no errors.
- `npm run build` → ok (electron-vite, renderer built in 998 ms).
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` → `"visible": {"open": true, "heading": "Stretch & pitch", "panel": [576, 716], "ratio": true, "pitch": true, "quality": true, "apply": true, "remove": true, "summary": true, "removeLabel": "Remove stretch"}`, `"inView": true`, `"labelsOk": true`, 7 themes all `"applyDisabled": true, "applyOpacity": "0.4", "removeOpacity": "1"`, `"focusOk": true`, `"big": {"viewport": [1440, 900]}`, `"summary": "Stretched 2.000 s → 4.000 s (192000 samples)."`, `"lengthAfterUndo": "Length 2 s"`, `"pass": true`.
- `npm test` → `ℹ tests 4255 · ℹ pass 4252 · ℹ fail 0 · ℹ skipped 3`.
- `npm run docs:map:check` → stale → `npm run docs:map` → "Generated docs/MAP.md (1870 inventoried files)".

## Follow-ups
- planning/queue/35801b-UIREVIEW-DAW-E9-fix.md (last review round; review-loop cap).
- L1 (migrate old Clip NumberFields to shared fields) stays for later polish.
