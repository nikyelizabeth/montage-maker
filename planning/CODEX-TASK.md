## STATE (updated 2026-11-08 by Claude)
Last commit: this session's report commit (code CP1-5 at d9505513)
Done: CP1-CP5 (earlier commits), CP6 shots + typecheck + npm test 2873/0 + build
Next action: follow-up queued 3444f9b-UX-onboarding-visual-match-c.md covers recomposing fidelity composites and the stale harness checks
Failing: harness checks "step 1 action row" and "Finish later" (stale by manager decision)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-onboarding-visual-match-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-onboarding-visual-match
Owns: src/renderer/src/components/SetupWizard.tsx and its CSS (.onb-*), test/setupWizard*.test.ts*
Must-not-touch: profile/encryption logic, settings keys, native/

## Goal
Finish the remaining checkpoints of UX-onboarding-visual-match (CP1 frame and CP2 Welcome are committed: 8afd245c, 0ee0b334). Make steps 2-6 look like their panels in planning/designs/concept/Onboarding.png. Keep every option (inside Advanced expanders); no feature changes.

## Checkpoints (one commit each; typecheck + setupWizardKeyboard + setupWizardSteps tests each time)
1. Step 2 What to make: 3x2 grid of studio tiles (icon tile in studio accent, name, one-line hint, check badge top-right, accent border when picked). Built studios (Video, Music, Combined) pickable; Live/Image/Documents only if those studios exist, else omit and list MISSING + task id. Footnote "You can add or hide studios anytime." Done when: shot of step 2 shows the grid; tiles toggle by keyboard.
2. Step 3 Pick your look: 4x2 theme preview tiles (only themes that exist) + accent dots row; keep High contrast and live-apply. Done when: tiles shot + AppearanceSettings options still reachable.
3. Step 4 Profile: two columns, form left (Name, PIN checkbox, PIN field), info cards right (Encrypted on this device; Private Browsing). Done when: shot matches; app-lock flow still opens SecurityDialog.
4. Step 5 Quick setup: one row per picked studio with left accent bar, summary, Change / Test sound link; "Skip all" link. Step 6 lands on Home with the START HERE strip. Done when: shot matches.
5. Fonts: Space Grotesk titles, Inter body (bundled fonts from 3444b53).
6. Re-shoot all six steps (ux-onboarding-steps-shot.mjs, 100% and 150%), recompose planning/reports/fidelity/onboarding-*.png, update Onboarding checklist (PASS or MISSING + task id), full npm test, build.

## Manager decisions already made
- Step 1 has no footer; "Finish later" and "Use the defaults" buttons are gone (Esc still = Finish later; Skip setup = discard). Older harness checks that click those labels are stale and not part of this task.
- Dots keep a visually hidden step label so the keyboard test and screen readers still name each step.
