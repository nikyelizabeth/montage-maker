# UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now — independent UI review

Agent: claude-opus
Result: done
Release: 1.6.9 (lane A)
Reviewed change: FIX-UIREVIEW-QA-all-themes-sweep-now (9ad725a3 tokens, 9f32ceb3 baselines), report planning/reports/FIX-UIREVIEW-QA-all-themes-sweep-now.md

## Verdict: FAIL (2 medium, 4 low)
The token fix itself works: tile index numbers, "shared" chips and the length badge use white ink on the shared scrim and are readable in all 8 themes, and the Light idle meter segments are now clearly visible. The review fails on two medium items: (1) the tile badge overlap, which the builder deferred as layout work, garbles the "shared" chip on every tile in the 6 dark themes (I rate this medium, not low); (2) the "hc-light" theme draws exactly like Light, so Light + High contrast gives no extra contrast. Item 2 was there before this change, but the all-themes rule covers it.

## Journey status
No journey stage regressed. Video step 1 (Add media) and the Music empty state/transport are usable in all 8 themes.

## Images Read (myself)
- Board: planning/designs/concept/MainV3.png.
- App: test/ui/baselines/video-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png (8) and music-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png (8).
- CSS checked to confirm: styles.css `.dur-badge` (l.1311) and `.panel-chips` (l.1739) are both `position:absolute; bottom:6px; right:6px`. ui/tokens.css has a high-contrast block only for `[data-contrast='high'][data-theme='dark']` (l.109) and none for light. The harness (qa-ui-harness.mjs l.120) sets `data-contrast='high'` on the Light skin for hc-light.

## Standing owner rules
| Rule | Result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help on every screen | present in all 16 shots |
| "Music Video" naming (not "Combined") | Music bar tabs: Video / Music / Music Video ✓ (MainV3 board says "Combined", which is expected per the owner rule) |
| AI button (brand gradient) + export estimate chip before Export | Video: "~up to 3 s" chip, then Export, then AI ✓. Music: "Est. mix: —" chip + AI ✓ |
| One page selector on the left (studio pill) | ✓ "Video studio" / "Music studio" pill on the left |
| Brand A1 mark + MONTAGE MIRAGE wordmark | ✓ all themes |
| Tokens/typography | badges use `--on-scrim` on the shared `--scrim` (manager decision) ✓; no raw colours visible |
| All themes readable | badges ✓ in all 8. hc-light is identical to light (see table) |

## Difference table (board/rule vs app)
| Element | Board / rule | App | Difference | Severity |
|---|---|---|---|---|
| Media tile "shared" chip vs length badge "2.0s", Mirage/Studio/Hardware/Gray/Pink/HC | Badges on a tile are readable, with no overlapping labels (all-themes rule, ux-guidelines) | `.panel-chips` ("shared"/P-chips) is painted on top of `.dur-badge` ("2.0s") at the same bottom-right anchor; in the 6 dark themes "shared" looks overstruck/garbled on **every** tile; on Light/HC-light the overstrike shows less at 1366@100, but the length is still under the chip and cannot be read | Overlapping badges: one label garbled, the other hidden. Visible on every tile, every theme | **medium** (layout; own fix task 3462h1c1) |
| High contrast on the Light skin ("hc-light") | "High contrast" must look like high contrast in every theme (owner 2026-11-09 15:03) | video-hc-light and music-hc-light look identical to video-light / music-light: same surfaces, borders and muted text. tokens.css only overrides `[data-contrast='high'][data-theme='dark']` | High contrast does nothing on Light. Already there before this change | **medium** (tokens; fix task 3462h1c) |
| Light/HC-light idle meter segments | idle visible, but clearly different from lit (MainV3 shows lit segments as full-colour bars) | At `--meter-off: 0.5` the 13 idle segments read as a fairly saturated full ladder at "-∞ dB", so at a glance it can look like signal. No shot shows a lit meter on Light, so the lit vs idle difference is not shown | Idle is visible ✓; lit vs idle not shown | low (needs evidence; added to 3462h1c) |
| Music baselines mirage/pink | the meter row is part of the transport (MainV3) | music-mirage "Audio: starting…", music-pink "Audio: unavailable. engine stopped": no meter row, transport keys disabled; the other 6 themes have "ready, 48 kHz" | Evidence differs per run, not a product defect (known harness issue, builder "Not done") | low (harness; 3462hb / harness task) |
| Dark-theme tile ink | white on scrim | `--on-scrim` #fff, look unchanged vs before | none | — |
| Tile index "1"/"2" and "shared" ink, Light/HC-light | ≥4.5:1 light ink on scrim | white on the dark scrim, readable | fixed ✓ | — |
| Hover ⋯/✕ buttons, `.layout-box-no`, Library card badge | on-scrim ink | not in any shot (hover / Layout step / Library panel); unit test covers the token | not shown in evidence | low |
| Settings search placeholder clipping | — | out of scope (layout), recorded by the builder | deferred | — (not in these shots) |

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| Check | Finding | Severity |
|---|---|---|
| Badge legibility over light and dark pictures | Fixtures are bright green thumbnails; white on the 0.65 scrim is readable on them in all themes. The builder's unit test checks ≥4.5:1 over white, grey and black pictures. No shot with a dark or busy picture, but the scrim makes the ink independent of the picture | ✓ |
| Tile badge overlap | "shared" chip and length badge share the bottom-right anchor: garbled in dark themes, length hidden on Light. The user loses the clip length on photo/GIF/video tiles. Proposed: put `.panel-chips` and `.dur-badge` in one bottom-right flex row (gap = spacing token), or lift `.panel-chips` above the length badge | medium |
| Idle vs lit meter segments | Dark themes: idle at 0.22 is clearly dimmer than lit. Light: idle at 0.5 is visible but strong; lit state not shown | low |
| Focus/keyboard | The change only sets colours on overlay badges and meter opacity; no focusable element, tab order or focus-ring rule touched (diff 9ad725a3: colour/background/opacity only). Hover buttons keep their focus styles | ✓ unaffected |
| Discoverability / priority tiers | unchanged | ✓ |

## Deferred items (as stated by the builder)
- Tile badge overlap: "layout work, out of this task's scope" (manager decision: layout issues are separate layout tasks). I rate it **medium**, so it gets its own layout fix task, 3462h1c1.
- Harness evidence: Settings select shows "Mirage" because the harness sets data-skin directly; the Music audio state differs per run; the header export estimate is not frozen. Reason: belongs to a harness task (3462hb).
- Settings search placeholder clipping: layout, out of scope.
- Studio/Hardware look close to Mirage: theme design, 3435h.
- `design-check-allow` comments left on the five `var(--scrim)` lines; the old `.chip-mini.shared` `color: var(--muted)` is overridden later. Cosmetic.

## Queued
- planning/queue/3462h1c-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md: HC-light tokens + evidence of the Light meter lit vs idle state.
- planning/queue/3462h1c1-FIX-tile-badge-overlap.md: layout fix for the tile badge overlap.
- A new review `3462h1d-UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now` must follow both (the 3462h1c1 builder queues it).

## Commands run
- `git show 9ad725a3:planning/CODEX-TASK.md` (parent task headers / Owns).
- `git show 9ad725a3 --stat` → styles.css 30, appearance.ts 8, themeContrast.test.ts 44 lines changed. `git show 9ad725a3 -- src/renderer/src/styles.css` → only `color`, `background`, `opacity` and new custom properties changed; no layout, focus or tabindex rules.
- No product code changed, no tests run (review only; Must-not-touch src/, test/).
