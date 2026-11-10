# Task

Status: queued
Model: opus
Agents: claude-opus
Id: QA-all-themes-sweep-followups
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-all-themes-sweep-now (done; test/themeContrast.test.ts 32/32, nightly qa:ui 0 theme failures, baselines committed 42135bcf)
Owns: planning/app/checks/qa-ui-harness.mjs (launch/open retry only), src/shared/appearance.ts (custom-accent check + skin helpers), src/renderer/src/components/AppearanceSettings.tsx + SetupWizard.tsx (swatch colour only), src/renderer/src/components/TimelineView.tsx (TEXT_COLOR / OV_COLOR / outline colour constants only), src/renderer/src/styles.css (token blocks), test/themeContrast.test.ts, test/appearance.test.ts, test/ui/baselines (rows these changes touch), docs/FLAKY.md, planning/reports
Must-not-touch: layout/structure, behaviour other than the custom-accent acceptance rule, preview/export colours (never themed), stable data
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts test/appearance.test.ts test/theme.test.ts; `npm run qa:ui -- --matrix=nightly` once at the end (background + `node planning/app/wait-qa-ui.mjs <ISO>`), then full npm test + build

# Goal
Close what QA-all-themes-sweep-now left (report planning/reports/QA-all-themes-sweep-now.md, "Left"). Theme values/tokens only; no layout changes.

# Checkpoints
1. Harness flake `launch 1366x768@150` (docs/FLAKY.md row 2026-11-10): in qa-ui-harness.mjs wait for the app's ready signal before File > Open and retry the fixture open once when `open:false`. Done when: two consecutive full `npm run qa:ui -- --matrix=nightly` runs report 2872 checks (combo present) and 0 harness fails; FLAKY row updated with the evidence.
2. Custom accent on Gray: `checkCustomAccent` / `customColors` check only the Mirage and Light bases; Gray's panels are lighter (#36393f / #40444a). Extend the check to every skin's surfaces (SKIN_SURFACES) so a saved custom colour stays visible (3:1) and its text-safe variant reads (4.5:1) on every theme; an already-saved colour that now fails is KEPT in settings but shown with the existing plain-language warning (never silently changed or deleted). Done when: test/themeContrast.test.ts has a custom-accent sweep (e.g. 64 sampled colours x 7 theme variants) that passes, and test/appearance.test.ts custom-accent cases still pass.
3. Accent swatches on Gray: Settings > Appearance and the setup wizard paint swatches from ACCENT_COLORS[base]; use `skinAccentColors(skin, accent)` so Gray shows the colour it applies (Purple #9479ff, Blue #4f8ff7, Pink #ee57a1). Done when: unit/source test asserts the swatch uses skinAccentColors; one harness shot of Settings on Gray.
4. Timeline canvas colours on Light: TimelineView TEXT_COLOR (#e0a030 amber text bars) and OV_COLOR (#4aa8d8 overlay bars) are fixed in every theme and fall under 3:1 against the Light page; move them to tokens (`--timeline-text-bar`, `--timeline-overlay-bar`, dark = current values, Light = darker variants >= 3:1 on --bg/--panel and black label ink still >= 4.5:1 on the bar) read through the existing `v('--x', fallback)` helper. Done when: themeContrast test covers both tokens on all 7 variants; ux-tl-* Light shots re-shot and compared.
5. Queue the UI review `planning/queue/3462hb1-UIREVIEW-QA-all-themes-sweep-followups.md` (copy planning/queue/3462h1-UIREVIEW-QA-all-themes-sweep-now.md structure; screens: Settings Appearance on Gray, Video timeline on Light).
6. Report planning/reports/QA-all-themes-sweep-followups.md (per theme: checked / issues / fixed / left), refresh only the baselines these changes touch (`--update-baselines`, commit those rows, then `node planning/app/restore-baselines.mjs`), log line, commit.

# Manager decisions (already made in QA-all-themes-sweep-now)
- Muted text raised on Mirage (#9ca2b2), Studio (#999faf), Light (#535b6a), Gray (#c5c9d0) so muted text reads 4.5:1 on a selected row (accent-soft 18%) with every accent. Hardware/Pink/High contrast unchanged.
- Gray theme accent overrides (SKIN_ACCENT_OVERRIDES): Purple #9479ff/#b8a5ff, Blue #4f8ff7/#80b2ff, Pink #ee57a1/#f59cc7.
- Brand pink/violet as text/outline go through --brand-text-pink/--brand-text-violet (dark = brand colours; Light #be185d/#5638c9; Gray #ff66a8/#ab90ff). The brand gradient itself is unchanged.
- High contrast stays a dark-theme option ("High contrast (dark themes)"); hc-light renders as Light and is checked as such.
- Per-accent screenshots are not taken: every theme x accent pair is covered by test/themeContrast.test.ts; "Follow system" is covered by resolveSkin unit tests (the harness cannot flip the OS theme).
- Nightly baselines for all 8 themes x 3 sizes x 2 scales are committed (+~129 MB, 42135bcf) so the nightly release gate has something to compare against; if the repo size is a problem, move test/ui/baselines to Git LFS in a separate ops task (manager decision), never delete baselines.

# Platform fit
Reuses: design tokens in styles.css + src/shared/appearance.ts tables, test/themeContrast.test.ts. Registers: nothing new. Specialised: none. New shared pattern: no.

# Commit rule
One commit per checkpoint, subject ends with `(claude-opus)`; STATE in CODEX-TASK.md before each commit.
