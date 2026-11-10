# Task

Status: queued
Model: haiku
Agents: claude-opus
Id: FIX-hc-label-light
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Owns: src/renderer/src/components/AccessibilitySettings.tsx (the High contrast label only), docs/help/settings/appearance.md, docs/help/settings/accessibility.md, planning/reports/FIX-hc-label-light.md
Must-not-touch: token values (ui/tokens.css, appearance.ts, designTokens.ts), test/ui/baselines, native/, src/main/, export code, planning/reports/fidelity/SIGNOFF.md

# Goal
FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now made High contrast work on the Light skin too (`:root[data-contrast='high'][data-theme='light']`, HIGH_CONTRAST_LIGHT_SURFACES). The Settings checkbox still says "High contrast (dark themes)" (AccessibilitySettings.tsx l.64) and the two help pages repeat it. Make the label and help truthful.

## Platform fit
Reuses: existing Accessibility settings row. Registers: nothing. Specialised: none. Tests: none new (text only). New shared pattern: no.

## Checkpoints
1. Label `High contrast` (drop "(dark themes)") in AccessibilitySettings.tsx; help pages: "High contrast raises text and border contrast on dark themes and on Light (black text, dark borders on white)."
   Done when: `npm run typecheck` is clean, Grep for `dark themes)` in src/ and docs/help finds nothing, `node --import ./test/ts-hooks.mjs --test test/appearance.test.ts` passes.
2. Report, STATE, CODEX-LOG line, commit (`(<agent>)`). The settings-* qa:ui baselines show the label: refresh only settings-*-1366x768@100 rows if the text change is the only diff (then `node planning/app/restore-baselines.mjs`); otherwise list them for the next review.

## Manager decisions
- (claude-opus) Label text only; no new setting. High contrast applies to every skin whose base it covers (dark skins + Light).
