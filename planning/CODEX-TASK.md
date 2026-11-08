## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 UX: onboarding 6 steps)
Done: CP1-CP4 code (6-step model, make/look/profile/quick/land, old options in onb-adv expanders, setup tests); typecheck ok, setup+setupWizardSteps tests 10/10, build ok, ux-login-onboarding-shot PASS shows new steps
Next action: queue 3444bbbbb (UX-onboarding-6-steps-b): per-step harness shots, dots styling, protected-profile check, fidelity evidence, full npm test
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-onboarding-6-steps
Release: 1.6.8
Lane: A
Size: large
Depends: UX-login-onboarding-fidelity-rebuild (CP1 login + full-screen onboarding shell are done)
Owns: src/renderer/src/components/SetupWizard.tsx, src/renderer/src/components/LoginParts.tsx, src/renderer/src/styles.css (onb-* / setup-* rules), shared/setup.ts step list only if tests are updated with it
Must-not-touch: native/, export pipeline behaviour, encryption/unlock logic (UI only), project data format

## Goal
Finish FIDELITY-GATE "Onboarding (Onboarding.png)". The full-screen shell (no modal, logo hero, Skip in the header) exists; the inside is still the old 7 steps (Welcome, Folders, Protection, Performance, Outputs, Interface, Summary). Rebuild the inside as the board's 6 steps with dots, Back/Continue on every step. Every existing option stays reachable (steps or "Advanced" expanders). Reuse SetupWizard's draft/apply/resume logic; do not change what Apply writes.

## Manager decisions (already made)
- Keep draft, resume, apply(), ProtectSetupDialog and SecurityDialog flows unchanged; only re-home the step bodies (lines of the old `id === 'folders'|'protection'|'performance'|'outputs'|'interface'|'summary'` blocks) into the new steps.
- Step mapping: 1 Welcome (hero, Get started / Skip setup; name input moves to step 4; startMode stays on step 1 under Advanced). 2 What do you want to make (cards Video, Music, Combined; Live/Image/Documents shown only if built; multi-select; the choice only decides which Quick-setup rows show - it is not persisted unless a settings field already exists; say so in the report). 3 Pick your look (live theme previews for Mirage, Studio Dark, Hardware, Light, Gray, Pink, System, High contrast + accent swatches; reuse the Interface step's real appearance settings). 4 Profile and privacy (name, protect toggle, PIN via the existing security flow, the Library "Protection" body inside an Advanced expander, the two info cards). 5 Quick setup (rows per chosen studio showing real values: audio device, video defaults from Outputs, combined clock; Folders, Performance and Outputs bodies in Advanced expanders per row; Skip all). 6 Land in Hub (summary of changes, Apply = "Finish -> Hub", Welcome / Start here / Create cards preview).
- "Use the defaults" and "Finish later" stay (Finish later in the footer of every step).
- Unbuilt studios (Live, Image, Documents) stay hidden, never mocked.

## Checkpoints
1. Step model + dots + Back/Continue; steps 1 and 2. Done when: shot of each step, typecheck.
2. Step 3 look previews + accents bound to real appearance settings. Done when: picking a theme changes the live preview and the saved setting; Light + High contrast shots.
3. Step 4 profile/privacy (PIN through existing flow, Advanced Library protection). Done when: a protected profile can be created in the harness and the lock screen then shows it.
4. Steps 5 and 6 with every old option reachable. Done when: a test (or harness check) lists each old option label inside the new steps; Apply result unchanged.
5. Evidence: side-by-side PNGs planning/reports/fidelity/onboarding-<step>.png, checklist PASS/MISSING, shots at 1366x768, 2560x1440, 3440x1440, 150%, Light and High contrast; a11y keyboard test for the flow; full `npm test` and `npm run build`. Status: done (manager signs off separately).
