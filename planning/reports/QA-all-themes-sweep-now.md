# QA-all-themes-sweep-now (1.6.9)

Agent: claude-opus
Result: done
Date: 2026-11-10

## Journey status
No journey stage regressed: this task changes theme token values only (no layout, no behaviour). Full `npm test`: 3090 tests, 3089 pass, 0 fail, 1 skipped.

## What / why
Owner 2026-11-09 15:03 "make sure all themes work". Ran the nightly qa:ui matrix (8 theme variants: Mirage, Studio Dark, Hardware, Light, Gray, Pink, High contrast, High contrast on Light; 3 sizes 1366x768 / 1920x1080 / 3440x1440; scales 100 / 150 %) four times plus one combo rerun, added a token-contrast test for every theme x accent pair, and fixed every theme-value problem found with tokens.

## Commits
- 7c9985a8 cp1: test/themeContrast.test.ts (every theme x accent); muted raised on Mirage/Studio/Light/Gray; Gray accent overrides Purple/Blue/Pink.
- c7ec9646 cp2: music LCD counters + play key via `--brand-text-pink/violet` (Light/Gray ink); Home clock uses accent-2.
- 992f6eb5 cp3: Home kind chips (`--hub-video-chip`, Music Video chip via `--brand-text-violet`); range/radio/progress `accent-color: var(--accent)`.
- 42135bcf cp4: Command Search group headers use `--muted`; nightly baselines (all 8 themes x 3 sizes x 2 scales).
- (this commit): report, FLAKY row, follow-ups, log.

Touched modules: src/shared/appearance.ts + theme.ts (values/tables), src/renderer/src/styles.css (token blocks + token references), HubView.tsx (chip colour strings), CommandSearch.tsx (header colour), music/Canvases.tsx (fallback value), tests, test/ui/baselines.

## Token-contrast test (new, test/themeContrast.test.ts, 10 tests)
7 variants (6 skins + high contrast) x 8 accents. Checks: accent fill 3:1 on bg/panel/panel-2; accent-2 (accent text + focus ring) 4.5:1; label on fill 4.5:1; text and muted 4.5:1 on a selected row (18 % accent-soft); text 7:1 / muted+status 4.5:1; media-kind colours 3:1; disabled (40 %) vs enabled; per-theme accent overrides equal styles.css; brand ink on the LCD 4.5:1 and play key 3:1; Home kind chips 4.5:1.
First run (before fixes): 3 of 8 failed, 45 failing pairs (Gray Purple/Blue/Pink fills 2.25-2.78; Gray accent-2 3.60-4.44; muted on selected rows 3.66-4.50 on Mirage, Studio, Light, Gray). After fixes:
```
ℹ tests 32 (themeContrast + appearance + theme)
ℹ pass 32
ℹ fail 0
```

## Nightly qa:ui runs (`npm run qa:ui -- --matrix=nightly`)
| Run | Build | Checks | Pass | Fail | Blocking | Findings |
|---|---|---|---|---|---|---|
| 1 | cp1 | 2872 | 2298 | 569 | 18 | 18 high axe on hc-light: `.hub-clock-time` (Home clock = accent fill colour as text), music `.transport-time` (brand violet on Light LCD); 551 visual = cp1 muted change + no baselines for new themes. 0 geometry / focus / name / clipping fails in any theme |
| 2 | cp2 (+update-baselines) | 2449 | 2428 | 16 | 16 | 15 high axe hc-light: Home recent-card kind chip (page-coloured text on sky blue / brand violet); 1 harness launch flake 1366x768@150 |
| 3 | cp3 (+update-baselines) | 2872 | 2864 | 3 | 3 | 3 high axe hc-light: Command Search group header (60 % opacity text) |
| 4 | cp4 (+update-baselines) | 2449 | 2443 | 1 | 1 | only the harness launch flake 1366x768@150 (combo missing) |
| 4b | cp4, `--only=1366x768@150` | 429 | 428 | 0 | 0 | `qa:ui: PASS (pass 428, fail 0, untested 5, blocking 0)` |
Run 4 + 4b = the whole nightly matrix with 0 theme failures. Untested 5 (medium) = login/live/capture/image/documents "not present in this build" (unchanged, pre-existing).
Why hc-light found what Light did not: in high-contrast mode `.app::before` / `.header::after` are hidden, so axe can compute the backgrounds; on plain Light those layers make axe report "incomplete" instead of failing. The fixes apply to Light too.

## Per theme
| Theme | Checked | Issues found | Fixed | Left |
|---|---|---|---|---|
| Mirage | 13 surfaces x 3 sizes x 2 scales; 8 accents (token test) | muted on selected rows 3.66-4.49 | muted #8a91a3 -> #9ca2b2 | none |
| Studio Dark | same | muted on selected rows 4.14-4.50 | muted #9097a8 -> #999faf | none |
| Hardware | same | none | - | none |
| Light | same + hc-light | muted on selected rows 4.18-4.50; Home clock; music LCD time/counters + play key (brand colours ~2.8:1); Home Video/Music Video chips; Command Search group headers | muted #586070 -> #535b6a; clock accent-2; brand ink #be185d/#5638c9; `--hub-video-chip` #1f6aa5; headers `--muted` | timeline text/overlay bars (fixed amber/blue canvas colours) under 3:1 on the Light page -> 3462hb cp4 |
| Gray | same | Purple/Blue/Pink accents invisible-ish (2.25-2.78 fill, 3.60-4.44 text); muted on selected 4.30-4.49; LCD brand ink 4.38-4.49 | accent overrides; muted #c0c4cc -> #c5c9d0; brand ink #ff66a8/#ab90ff | custom accents not checked against Gray; swatches show base colour -> 3462hb cp2/cp3 |
| Pink | same | none in tokens; slider thumb Chromium blue (all themes) | range/radio/progress accent-color | none |
| High contrast | same | none (AAA test already) | - | none |
| Follow system | unit tests (resolveSkin/resolveTheme: dark -> Mirage, light -> Light) | - | - | harness cannot flip the OS theme (decision below) |
All themes: native range sliders / radios / progress were Chromium blue regardless of theme -> now the accent.

## Screenshots read (by me)
planning/app/shots/qa-ui/home-hc-light-1366x768@100.png (clock, chips before fix), music-gray-1366x768@100.png, video-pink-1366x768@100.png (blue slider), settings-hardware-1366x768@100.png, combined-hc-light-1366x768@100.png, test/ui/baselines/home-light-1366x768@100.png (after: readable clock + chips). All 8 themes' shots: planning/app/shots/qa-ui/<surface>-<theme>-<size>@<scale>.png; baselines in test/ui/baselines (42135bcf).

## Codex decisions (safest option, recorded)
- Token values only: muted adjusted per theme (smallest change that reaches 4.5:1 on selected rows, mixed toward the theme's own text colour); Hardware/Pink/HC unchanged. Brand gradient and Mirage pink identity untouched (only text/outline uses of brand colours get theme ink).
- Nightly baselines committed (+~129 MB, 651 files) so the owner-mandated nightly gate compares against something; `git restore --staged` / `git rm --cached` are refused in this session, so leaving them staged would have let the next commit include them silently. If repo size matters: Git LFS for test/ui/baselines as a separate ops task (manager), never deleting baselines.
- No per-accent screenshots: every theme x accent pair is covered by the token test (stronger than a spot shot). Follow-system covered by unit tests.
- SIGNOFF.md is already dirty with manager edits, so I did not edit it. Proposed manager SIGNOFF line: "QA-all-themes-sweep-now: nightly qa:ui 0 theme failures (8 themes x 3 sizes x 2 scales), token-contrast test 32/32, baselines 42135bcf."

## Follow-ups
- planning/queue/3462h1-UIREVIEW-QA-all-themes-sweep-now.md (independent UI review of these value changes, all themes).
- planning/queue/3462hb-QA-all-themes-sweep-followups.md: harness launch flake retry; custom accent checked on every theme; Gray swatches; timeline canvas bar colours on Light; its own UIREVIEW.
- docs/FLAKY.md row: qa:ui `launch 1366x768@150` (2 of 4 full nightly runs; rerun 428/0).

## Deviations
- Entry `git status` was not clean (many manager/runner paths: planning shots, deleted queue files, docs/MAP.md, etc.); none of them were committed by me except planning/CODEX-TASK.md (my task file) and planning/app/shots/qa-ui results are left as written by the harness (not committed).
- Manager: delete test/zzScratchTheme.test.ts (untracked scratch file, now an empty module; rm is refused here).
- Manager: move planning/QUIET (stale, from QB-seek-loop-soak-gap; no soak was running).
