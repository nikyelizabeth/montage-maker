# UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now — independent UI review

Agent: claude-opus
Result: done
Release: 1.6.9 (lane A)
Reviewed: 3462h1c (efbbdbfe, e95f3bd3, 8a690f79: High contrast on Light, Light meter lit-vs-idle) and 3462h1c1 (0f87cac9: media-tile bottom row `.tile-br`).

## Journey status
No journey stage changed; review only. Video step 1 (Add media): clip number, "shared" chip and length are all readable on every tile in all 8 themes.

## Verdict: PASS
No high or medium difference in the two reviewed changes. Low findings and untested items are listed below; per the manager note (2026-11-10 01:00, last review round) they go to `planning/queue-hold/3462h1d1-FIX-tile-sizes-hc-polish-v5.md` for visual polish v5 (3465b). No new review is queued.

## Images Read (by me, this session)
- planning/designs/concept/MainV3.png (board; Music arrangement, transport, meter strip. It has no Video media grid, so the tile row is judged against ux-guidelines and the previous review, not a board region.)
- test/ui/baselines/video-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png (8)
- test/ui/baselines/music-{mirage,light,hc-light}-1366x768@100.png (3)
- test/ui/baselines/home-hc-light-1366x768@100.png, test/ui/baselines/settings-hc-light-1366x768@100.png (2)
Also read: src/renderer/src/styles.css l.1225-1370 (`.badge`, `.index`, `.hover-actions`, `.status-badges`, `.tile-br`, `.dur-badge`, compact/list overrides) and the two builder reports.

Not shot (no existing check script covers them; writing one is outside this task's Owns): Compact and Large tile sizes, a tile with P1/P2 chips, keyboard focus ring on a tile. Builder's qa:ui run reports `keyboard: controls named + focus ring video-{8 themes}` pass; I did not see that output myself.

## Table 1 — visual differences (element | board | app | difference | severity)
| Element | Board / rule | App (shots Read) | Difference | Severity |
|---|---|---|---|---|
| Tile bottom row, Comfortable, 8 themes | length + chips side by side, both readable; nothing covered (3462h1b finding) | "1 · shared · 4.0s" (and "2 · …") in one row at y≈441, dark scrim pills, light ink; identical in mirage/studio/hardware/light/gray/pink/hc/hc-light | none | — |
| Tile top edge (PHOTO badge left, status dot right) | not covered by bottom row | PHOTO at y≈406, pink status dot top-right; bottom row 35 px lower; no overlap in any theme | none | — |
| Hover ⋯/✕ and focus ring | not covered | not visible in idle shots; CSS: `.hover-actions` top:4px right:4px, row is bottom-anchored → cannot meet at Comfortable | untested in a shot | low (untested) |
| Compact tile with "12 · shared · P1 · P2 · 4.0s" | no overlap, no clipping | not shot. CSS: `.panel-chips` is `white-space: nowrap` and one flex item, so on a narrow Compact tile a 3-chip group wraps upward as a whole but can be wider than the tile and be clipped/overflow horizontally; with 2-3 wrapped lines the row may reach the PHOTO badge on a short Compact thumb | possible clip/overlap, unverified | low (untested) |
| High contrast on Light (video, music, home, settings) | HC-light visibly stronger than Light | hc-light: pure white page, pink wash gone, black text, dark #4a505e outlines on every button/chip/select/stepper/card (Add files, Photos, Sort chips, Quick/Advanced, transport keys, LCD, Home cards); Light: pale borders, tinted bg | clearly higher contrast, as intended | — |
| Light meter idle vs lit (music-light, music-hc-light) | lit segments distinguishable from idle (MainV3 strip) | only the idle state is in the shots (no signal in the fixture): 12 bars, green→amber→lilac at 0.5 opacity, visible on both bg | lit state not visible in any shot; proven only by the unit test (builder output 1.70-2.55:1) | low |
| music-mirage baseline | — | captured at "Audio: starting…", meter strip absent, transport keys dimmed | run-state capture (known flaky row in both builder reports), not caused by these changes | low |
| settings-hc-light baseline | honest UI | Theme select shows "Mirage" and the High contrast box is unchecked while the page renders hc-light (harness sets data-theme/data-contrast directly) | baseline does not show the real settings path to hc-light | low |
| Menu row / brand | File Edit View Media AI Tools Window Help; A1 mark + MONTAGE MIRAGE | correct on every video/music shot; Home row has the same menus | none | — |
| Studio bar | AI gradient button, estimate chip before Export; "Music Video" naming | Video: "~up to 3 s" chip before Export, AI button; Music: "Est. mix: —" chip, AI button, tabs "Video / Music / Music Video" | none | — |
| Tokens/typography of new row | tokens, no raw values | `gap: var(--space-1)`, `--scrim`, `--on-scrim` unchanged; 10px sizes are pre-existing `design-check-allow` badge sizes | none | — |

### MISSING items with stated reason
- Compact/Large/P-chip/focus shots: builder said harness via `powershell -File` was refused in its session; no existing check script shoots them; carried to the hold file.
- Light meter lit state: the qa:ui fixture has no audio signal; covered by `themeContrast`/meter unit test only.

## Table 2 — UX check (owner philosophy 2026-11-08)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | none added; clip number, chips and length are labels, not controls | — |
| Look-alike buttons, different behaviour | "shared" pill (label) looks like the filter chips row "Shared 2 / P1 0 / P2 0" above the grid but is smaller and on a scrim; acceptable | — |
| Priority tier | length/number/panel = Primary info on the tile; correct | — |
| Unclear labels | Settings › Accessibility still reads "High contrast (dark themes)" (AccessibilitySettings.tsx:64) although it now works on Light — misleading text. Already tracked: planning/queue-hold/3462h1cb-FIX-hc-label-light.md | medium, outside the reviewed changes, already tracked (no new task) |
| Command registry / Ctrl K | unchanged; High contrast toggle reachable via Preferences search | — |
| Next step obvious | "Next: Layout and timing →" primary button visible in every theme | — |
| Clutter vs wasted space | one compact row instead of two overlapping pills: less clutter. Pre-existing hint lines ("Click, Ctrl+click or Shift+click to select", "Recommended: …") conflict with the 2026-11-08 help-text rule; not from these changes | low, pre-existing |
| Small window 1366x768 | everything in view; tile row fits at Comfortable | — |
| Keyboard / focus | builder reports focus-ring checks pass for all 8 video rows; HC-light focus ring visible on the Preferences search field (settings-hc-light) | — |

## Follow-ups
- planning/queue-hold/3462h1d1-FIX-tile-sizes-hc-polish-v5.md (hold, for visual polish v5 / 3465b): shoot Compact/Large/P-chip/focus tiles and fix any clipping; meter lit-state shot; harness Settings state for hc-light. No review queued (manager: last round).
- Existing: planning/queue-hold/3462h1cb-FIX-hc-label-light.md (label).

## Checks
Review only; no product code, tests, or baselines changed, so no typecheck/test run was needed for this commit.
