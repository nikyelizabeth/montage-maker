## STATE (updated 2026-11-10T01:30 by claude-opus)
Last commit: 9ad725a3 FIX-UIREVIEW-QA-all-themes-sweep-now cp1+2 (+ cp3 commit: baselines, report, review queue file, Status done)
Done: cp1, cp2 (item 2 deferred as layout), cp3
Next action: none (task done); review 3462h1b queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: 9ad725a3 + cp3 commit
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-QA-all-themes-sweep-now
Owns: src/renderer/src/styles.css (tokens + the .index / .chip-mini.shared / media-tile overlay rules only), src/shared/appearance.ts (values only), test/themeContrast.test.ts, test/ui/baselines rows touched (video-*, music-* only if changed), planning/reports/FIX-UIREVIEW-QA-all-themes-sweep-now.md, planning/queue (the 3462h1b review file only)
Must-not-touch: layout of any screen, native/, src/main/, export/preview code, planning/reports/fidelity/SIGNOFF.md, any baseline row not touched by this fix
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts (+ test/appearance.test.ts); qa:ui for video + music surfaces in light, hc-light, mirage (1366x768@100 and @150)

# Goal
Fix the differences found by UIREVIEW-QA-all-themes-sweep-now (report: planning/reports/UIREVIEW-QA-all-themes-sweep-now.md). Theme/token-level fixes only, every theme must stay readable (owner 2026-11-09 15:03 "make sure all themes work").

## Differences to fix
1. MEDIUM â€” Light + HC-light, Video media grid tiles: the index badge (`.index`, styles.css ~l.1253, inherits `--text`) and the "shared" chip (`.chip-mini.shared`, ~l.1748, `color: var(--muted)`) sit on a fixed `rgba(0,0,0,.6)` scrim over the picture, so on Light they render dark-on-dark (unreadable).
   Fix: add ONE on-scrim ink token (e.g. `--on-scrim` light ink, same in every theme, next to `--warn-on-dark`) plus a scrim token if useful, mirror it in src/shared/appearance.ts, and use it for `.index`, `.chip-mini.shared` and any other badge on the same `rgba(0,0,0,.6)` scrim (grep the literal; e.g. dur-badge). Add a contrast assertion (on-scrim ink vs 60% black over white and over black â‰¥ 4.5:1) to test/themeContrast.test.ts.
   Done when: video-light and video-hc-light 1366x768@100 shots show "1"/"2" and "shared" clearly readable; you Read both the before and after images; contrast test passes.
2. LOW â€” dark themes, same tile: the "shared" chip text looks doubled/overstruck at 100%. Find what overlaps it (hover strip, remove âœ•, second label) and fix only if it is a token/visibility issue (e.g. hidden element still painting); if it needs layout work, write it under "Not done" in the report.
   Done when: video-mirage shot shows one clean "shared" label, or the report explains the cause and why it is deferred.
3. LOW â€” Light/HC-light Music idle meter segments are very pale. Check the meter "off" segment tokens on Light; raise them only if the off segments are below 1.5:1 against the transport surface (non-text graphic, decorative idle state). Done when: report gives the measured ratio and the decision.

Not in scope (record only, do not fix here): Settings search placeholder clipping (layout); Studio/Hardware looking close to Mirage (theme design, 3435h); harness evidence issues (Settings select shows "Mirage" because qa-ui-harness sets data-skin directly; Music baseline audio state differs per theme) â€” mention them as follow-ups for a harness task.

## Checkpoints
1. Item 1 fix + contrast test. Done when: typecheck + themeContrast/appearance tests pass (quote output) and both light shots are Read and readable. Commit.
2. Items 2-3 investigated/fixed. Done when: shots Read, report states outcome. Commit.
3. Re-shoot video/music in ALL 8 themes at 1366x768@100 (Read each video shot), refresh only the baseline rows this change touched, run `node planning/app/restore-baselines.mjs` for the rest. Write planning/reports/FIX-UIREVIEW-QA-all-themes-sweep-now.md with a difference table (element | before | after | fixed/MISSING-with-reason). Queue the review `planning/queue/3462h1b-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md, Depends: FIX-UIREVIEW-QA-all-themes-sweep-now). Set Status done. Commit (git add -f for planning files).

## Platform fit
- Reuses: existing design tokens (`--warn-on-dark` pattern), theme blocks in styles.css, SKIN values in src/shared/appearance.ts, test/themeContrast.test.ts.
- Registers: nothing new (no commands/panels).
- Specialised: none.
- Tests: themeContrast assertion for on-scrim ink.
- New shared pattern?: one token (`--on-scrim`) for text on picture scrims â€” small compliant variation, no gate approval needed.

## Manager decisions (made by the reviewer, UIREVIEW-QA-all-themes-sweep-now)
- Badges on picture scrims use a fixed light ink in every theme (the scrim is always dark), not a theme text token.
- Layout issues found in review are out of scope for this token fix; they go to the report's "Not done".
- Commit rule: one commit per checkpoint, subject ends with `(claude-opus)`.
