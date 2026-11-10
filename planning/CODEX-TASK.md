## STATE (updated 2026-11-09 by claude-opus)
Last commit: (cp1, this commit) theme token contrast test + fixes
Done: cp1 (test/themeContrast.test.ts every theme x accent; fixes: muted on Mirage/Studio/Light/Gray, Gray accent overrides purple/blue/pink)
Next action: run `npm run qa:ui -- --matrix=nightly` (background + wait-qa-ui.mjs), review shots per theme, fix token issues, report.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty manager paths left alone; test/zzScratchTheme.test.ts = Manager: delete)

# Task

Status: ready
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
