## STATE (updated 2026-11-07 by Claude)
Last commit: (this A4 commit) on top of 77c6df31
Done: A1, A2 code+test, A3, A4 (accent 'mirage' #FF4F9A is default, saved accents kept; elevation/counter tokens + token test; appearance test 18/18, typecheck clean)
Next action: B1 shell restyle (top bar, login/picker, lock, Home, Settings, dialogs, menus, toasts, Command search) + harness screenshots Mirage + one other theme at 1280x800 and 4K; A2 screenshots still owed (hw.ps1 harness).
Failing: none
Files in progress (uncommitted): none (other dirty planning/ files pre-existed)

# Task

Status: ready
Model: sonnet
Id: UX-app-wide-design-standard-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-app-wide-design-standard (A1 done, commit bb1a7cb8)
Owns: src/renderer (styles.css tokens, appearance, AppearanceSettings, shell screens), src/shared/theme.ts, src/shared/appearance.ts + test/appearance.test.ts, src/main (window background/title-bar colours only), docs/help, planning/app/checks, docs/spec
Must-not-touch: native/, export/render pipeline, security/encryption logic (visuals of lock/login screens only), saved project data (only UI prefs)

## Goal
Finish slice A and do slice B of planning/CODEX-TASK.md (original text: UX-app-wide-design-standard). A1 is committed: themes mirage/studio/hardware/light/gray/pink + system in `src/shared/appearance.ts` (`SKIN_SURFACES`, `resolveSkin`, `skinBase`), `data-skin` CSS blocks in styles.css, AA contrast + parity test.

## Checkpoints
1. A2 Settings > Appearance live previews of each theme (swatch card per theme from `SKIN_SURFACES`, no new raw colours). Done when: test asserts a preview per `THEME_MODES` entry + screenshots of Settings in all themes.
2. A3 High-contrast Mirage variant (`forced-colors` and a pref), reduced-motion turns off counter glow/animations, counter font switch (plain). Done when: test/appearance.test.ts covers them.
3. A4 Mirage pink default accent #FF4F9A for users who never chose an accent (keep any saved accent); token for counter display style, type scale, spacing, radius, elevation; "every theme defines every token" test extended to them. Done when: tests pass.
4. B1 Shell restyle: top bar/workspace switcher, login/profile picker, lock screen, decoy/Private Browsing indicators (visuals only), Home, Settings, dialogs, menus, toasts, Command search. Done when: harness screenshots in Mirage + one other theme at 1280x800 and 4K; privacy harness passes.

## Manager decisions (already made)
- `data-theme` stays light|dark (base); `data-skin` holds the concrete theme. Legacy stored `dark` migrates to `mirage`; default is `mirage`.
- Visual alignment only; no behaviour change; existing tests/harness unchanged.
- Report: planning/reports/UX-app-wide-design-standard-b.md. Typecheck + relevant tests per checkpoint; full npm test once before the last commit.
