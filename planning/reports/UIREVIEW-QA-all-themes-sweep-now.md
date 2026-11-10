# UIREVIEW-QA-all-themes-sweep-now

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 1 medium, 6 low) — fix task `planning/queue/3462h1a-FIX-UIREVIEW-QA-all-themes-sweep-now.md`, re-review `3462h1b-UIREVIEW-...` must follow it.

## Scope reviewed
Change under review: commits 7c9985a8, c7ec9646, 992f6eb5, 42135bcf (theme token values only). Independent review: I did not build this change.

Images Read (all 1366x768@100, `test/ui/baselines/<surface>-<theme>-1366x768@100.png`): home, music, video, dialog-command-search, settings x mirage, studio, hardware, light, gray, pink, hc, hc-light = **40 images**, plus boards `planning/designs/concept/HomeV2.png` and `MainV3.png`.
CSS root causes checked in `src/renderer/src/styles.css` (`.index` l.1253, `.chip-mini.shared` l.1748, theme blocks l.27-125). No product code changed by this task.

## Journey status
No journey stage regressed: Home, Music (empty state), Video step 1, Command Search and Preferences are usable in every theme. One readability defect on Light/HC-light media tiles (below).

## What passes (all 8 themes)
- Brand (Protected tier) on Mirage: A1 mark + MONTAGE MIRAGE wordmark with brand gradient in header and studio bar; pink accent identity, pink top rule, pink Resume/Export/Next buttons; AI button violet. Matches HomeV2 / MainV3 intent.
- Music LCD `TIME 0:00.00` uses the violet brand ink as on MainV3 (darker violet on Light/HC-light, lighter on Gray) — readable everywhere. Play key outline pink, readable on every surface; disabled transport (Mirage/Pink, engine not ready) clearly dimmer than enabled.
- Home clock (accent-2) readable in all themes, darker pink ink on Light.
- Home "Video" kind chip: white on blue (darker blue on Light/HC-light) readable everywhere; matches HomeV2 chip style.
- Range slider (Video "View" zoom), checkboxes and Quick/Advanced toggle follow the pink accent in every theme (no Chromium blue left on the reviewed screens).
- Command Search: group header "PROJECT" in `--muted` readable in every theme incl. Light; selected row (accent-soft) readable; input focus ring visible.
- Preferences: focus ring on search field and selected theme card visible in all themes; accent swatch selection visible; muted helper text readable.
- Playhead (pink) and timeline track colours visible in all themes; HC/HC-light borders are stronger and the "MONTAGE MIRAGE" footer mark is full-contrast as intended.
- Nothing clipped or hidden by the change (layout identical across themes).

## Differences

| theme | screen | element | expected | app | severity |
|---|---|---|---|---|---|
| light, hc-light | Video (step 1 media grid) | Tile overlay badges: index number "1"/"2" (`.index`, inherits `--text`) and "shared" chip (`.chip-mini.shared`, `color: var(--muted)`), both on fixed `rgba(0,0,0,.6)` scrim over the thumbnail | Light ink on the dark scrim in every theme (≥4.5:1), as on the dark themes | Dark text (#1b1e26 / #535b6a) on ~60% black over the picture: number and "shared" practically unreadable. cp1 made Light `--muted` darker, so the chip got worse | **medium** |
| mirage, studio, hardware, gray, pink, hc | Video (media grid) | "shared" chip text | One clean label | Text looks doubled/overstruck ("sha̶red") at 100% — something (likely the hover/remove strip or a second label) overlaps the chip | low |
| studio, hardware | Home, Video, Search, Settings | Theme identity | Recognisably different from Mirage | Near-identical to Mirage at a glance (only `--bg/--panel/--border/--muted` shift slightly; pink gradients dominate). By design of 3435h slice A; not a regression | low |
| light, hc-light | Music | Idle level meter segments | Visible "off" segments | Very pale pastel segments on the light transport bar; acceptable for idle, check they are clearly visible with signal | low |
| all | Settings | Search settings field | Full placeholder, spacing above "APPEARANCE" | Placeholder clipped "Search settings (theme, b…", field crowds the APPEARANCE heading. Pre-existing, not token-related | low |
| all (evidence) | Settings | Theme select / HC checkbox | Reflect the theme shown | Harness sets `data-skin`/`data-contrast` directly (`qa-ui-harness.mjs` setTheme), so every baseline shows Theme = "Mirage" and High contrast unchecked. Misleading evidence, not a product bug | low |
| all (evidence) | Music | Audio status line / transport state | Same state in every baseline | Mirage "Audio: starting…", Pink "Audio: unavailable. engine stopped" (transport disabled, no meter), others "ready, 48 kHz". Non-deterministic baseline state → possible flaky qa:ui diffs | low |

## Follow-ups
- `planning/queue/3462h1a-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (medium + the in-scope lows), then a new review `3462h1b-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now`.

## Deviations
None. Review only; no product code, tests or baselines touched. SIGNOFF is the manager's.
