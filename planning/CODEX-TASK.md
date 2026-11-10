## STATE (updated 2026-11-10 by claude-opus)
Last commit: efbbdbfe cp1+2 (cp3+4 commit follows)
Done: cp1, cp2, cp3, cp4
Next action: none; task done. Follow-up planning/queue/3462h1cb-FIX-hc-label-light.md.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Owns: src/renderer styles/tokens (src/renderer/src/styles.css, src/renderer/src/ui/tokens.css), src/shared/appearance.ts values, src/shared/designTokens.ts (generated tokens text, if tokens.css is generated from it), test/themeContrast.test.ts, test/ui/baselines rows touched, planning/reports/FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md, planning/queue (review file only)
Must-not-touch: media-tile layout (.panel-chips / .dur-badge positions: task 3462h1c1), native/, src/main/, export code, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the token-level findings of planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md (all-themes rule, owner 2026-11-09 15:03).

## Platform fit
Reuses: the shared design tokens (ui/tokens.css, HIGH_CONTRAST_SURFACES in src/shared/appearance.ts). Registers: nothing new. Specialised: none. Tests: themeContrast.test.ts. New shared pattern: no (a light variant of the existing high-contrast token block).

## Differences to fix
1. **MEDIUM: High contrast does nothing on the Light skin.** video-hc-light / music-hc-light baselines look identical to video-light / music-light. ui/tokens.css overrides only `:root[data-contrast='high'][data-theme='dark']` (l.109). Add `:root[data-contrast='high'][data-theme='light']` with high-contrast light surfaces: white bg/panels, near-black text, dark muted text (â‰¥7:1 on bg), strong dark borders (â‰¥3:1 non-text), counter glow none. Mirror it as a `HIGH_CONTRAST_LIGHT_SURFACES` value set in appearance.ts (same pattern as HIGH_CONTRAST_SURFACES), and in designTokens.ts if tokens.css is generated from it.
2. **LOW: Light meter, lit vs idle.** Idle segments at `--meter-off: 0.5` are visible but strong. Show lit vs idle on Light (unit test: lit segment colour vs idle colour on the transport surface differ by â‰¥1.5:1, or a harness shot with signal). Keep 0.5 unless the evidence shows idle and lit cannot be told apart.

## Checkpoints
1. Add the light high-contrast tokens and the appearance.ts value set; add themeContrast tests: hc-light text â‰¥7:1, muted â‰¥4.5:1, border â‰¥3:1 against bg/panel/panel-2.
   Done when: `npm run typecheck` is clean and `node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts test/appearance.test.ts` passes (quote the counts).
2. Add the lit vs idle meter evidence (item 2).
   Done when: the test passes, or a shot is Read and named in the report.
3. Re-shoot `npm run qa:ui -- --matrix=nightly --only=1366x768@100`. Read video-hc-light, music-hc-light, home-hc-light, settings-hc-light and the matching light shots; they must now differ visibly (stronger borders and text). Update only the hc-light rows (`--update-baselines`, commit only the rows this change touched, then `node planning/app/restore-baselines.mjs`).
   Done when: the report has a before/after table (element | before | after | fixed) and the shots were Read.
4. Report, STATE, CODEX-LOG line, commit (`(claude-opus)`).

A new review `3462h1d-UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now` must follow this task and 3462h1c1 (3462h1c1 queues it).

## Manager decisions
- (reviewer decision) High contrast on Light = a light variant of the existing dark high-contrast block. Same token names, no new tokens or skins.
- `--on-scrim` / `--scrim` stay as decided (fixed light ink on the shared scrim).
- Light `--meter-off` stays 0.5 unless the evidence shows it fails.
