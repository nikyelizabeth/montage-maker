## STATE (updated 2026-11-09 by claude-opus)
Last commit: (cp5, this commit) report, FLAKY row, follow-ups, log (cp4 = 42135bcf)
Done: cp1 7c9985a8 (token contrast test + muted/Gray accent fixes); cp2 nightly run 1 (2872 checks: 18 high = hc-light axe .hub-clock-time / music .transport-time; 551 visual = muted change + no nightly baselines; 0 geometry/focus/name fails) -> fixed with --brand-text-pink/violet tokens (Light + Gray ink) and .hub-clock-time var(--accent-2)
cp3: nightly run 2 = 16 high (15 hc-light axe on Home kind chip: --bg text on track-5 / mirage-violet; 1 harness launch flake 1366x768@150) -> --hub-video-chip token + chip uses --brand-text-violet; range/radio/progress accent-color = accent (was Chromium blue in every theme)
cp4: command-search group headers use --muted (were 60% opacity text, failed on Light); nightly run 4 = 2443 pass, 0 theme fails, 1 harness launch flake (1366x768@150), rerun of that combo 428 pass / 0 fail; npm test 3090 tests 3089 pass 0 fail 1 skipped; all nightly baselines refreshed/added (PR rows changed by cp1-4 + new-theme/3440 rows, +~129 MB) in this commit
cp5: report planning/reports/QA-all-themes-sweep-now.md, CODEX-REPORT, FLAKY row, follow-ups 3462h1-UIREVIEW + 3462hb, log.
Next action: none (task done; next = 3462h1 UIREVIEW, 3462hb follow-ups).
Failing: none
Files in progress (uncommitted): none (pre-existing dirty manager paths left alone; test/zzScratchTheme.test.ts = Manager: delete)

# Task

Status: done
Output: 7c9985a8, c7ec9646, 992f6eb5, 42135bcf, report commit
Model: opus
Agents: claude-opus
Id: QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: medium
Depends: 3462g (do not run during the RT soaks â€” it loads the PC)
Owns: src/renderer styles/tokens for theme fixes, src/shared/appearance.ts + designTokens.ts (values only), planning/app/shots baselines, planning/reports/fidelity/SIGNOFF.md lines, tests
Must-not-touch: layout/structure (theme values only), behaviour

# Goal
Owner 2026-11-09 15:03: "make sure all themes work". Find theme problems NOW rather than at release QA.
1. Run `npm run qa:ui -- --matrix=nightly` (all themes x 3 sizes x 2 scales) serially on current develop; plus System following OS light and dark.
2. Screenshot every studio/page/dialog/menu in each theme â€” Mirage, Studio Dark, Hardware, Light, Gray, Pink, High contrast â€” with each accent spot-checked on Light and Mirage. Check readable text (WCAG AA 4.5:1 body, 3:1 large/UI), visible focus rings, meters/waveforms/selection/playhead/clip colours, disabled vs enabled distinguishable, no invisible icons, no hard-coded colours.
3. Fix theme-value issues directly (tokens, not one-off overrides); add a token-contrast test covering every theme Ã— accent pair; refresh baselines with SIGNOFF lines.
4. Anything structural â†’ numbered follow-up before 3496.
Report per theme: checked / issues found / fixed / left.
