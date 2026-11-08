## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 UX: Login/lock rebuilt per Login.png (CP1)
Done: CP1 (LockScreen + HomePage chooser share login-* layout: stacked lockup, profile card, unlock card w/ PIN/password field, footer w/ version/theme, watermark). MISSING: other profile cards (Studio/Guest) and "+ Add profile" only when addMode allows - multi-profile list not built; "Open a Private Browsing window" on lock screen omitted - Browser is locked by design while app locked (needs owner security decision, not faked); "Forgot PIN?" omitted (no reset flow; "Sign in a different way" covers backups).
Next action: CP2 - rebuild SetupWizard (src/renderer/src/components/SetupWizard.tsx, mounted at App.tsx ~2303) as full-screen 6-step flow per planning/designs/concept/Onboarding.png; keep every existing option (folders, performance, outputs, interface, summary) in steps or Advanced expanders; Skip always visible. Then CP3 evidence (side-by-sides, Light/High-contrast, sizes), full npm test + build.
Failing: none (typecheck ok; test/a11yKeyboard.test.tsx 7/7)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-login-onboarding-fidelity-rebuild
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (ProfileChooser, LockScreen UI, SetupWizard -> full-screen onboarding)
Must-not-touch: native/, export pipeline behaviour, encryption/unlock logic (UI only), project data format

## Goal
Manager FAIL at 19:58 PT (planning/reports/fidelity/SIGNOFF.md). Rebuild Login / profile chooser + lock and first-run Onboarding (boards Login.png, Onboarding.png) so it looks like the board. Follow planning/roadmap/FIDELITY-GATE.md exactly: every checklist item for these screens must be PASS, or MISSING only with "backing feature not built yet - task <id>". Start by taking a fresh screenshot, then work section by section, re-shooting after each. Keep every existing feature reachable (reachability test). Use shared components/tokens; replace old layout code where needed - do not keep the old layout. Up to 6 extra slices allowed (sort before 3445).

## Checkpoints
1. Profile chooser + unlock card + Private Browsing button + footer + watermark per Login.png (unlock logic untouched).
2. Onboarding as a full-screen 6-step flow per Onboarding.png; every existing setup option kept (in steps or Advanced expanders); Skip always visible.
3. Side-by-side PNGs planning/reports/fidelity/login.png and onboarding.png (each step) + checklist; a11y keyboard test; typecheck, full npm test + build. Status: done (manager signs off separately).

Menu row (owner 20:01 PT): Login/lock and Onboarding have NO menu row; everywhere else keeps it (HomeMenuV1.png).

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.
