## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-onboarding-look-and-icons)
Done: CP1, CP2, CP3, CP4
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-onboarding-look-and-icons
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: SetupWizard.tsx steps 2-4 + .onb-* CSS
Must-not-touch: profile/encryption/App lock logic, settings keys, native/

## Why
Manager review 04:25 PT of planning/reports/fidelity/onboarding-*.png vs Onboarding.png: Welcome matches. Remaining:
- Step 2 tiles use letter placeholders (V / M / C) and are ~2x the board size. The studio icons ALREADY exist (Home Create cards use music note / video camera / combined icons from icons.tsx) â€” use them; this is not MISSING.
- Step 3 "Pick your look" is still a settings form (Theme dropdown, "Theme previews" label, Music surfaces dropdown, scrolling) â€” the board is a 4x2 grid of theme preview tiles + an accent dot row, nothing else.
- Step 4 is text-heavy and the shot caught a hover tooltip over the form.
Finish all in this session; no follow-up file.

## Checkpoints
1. Step 2: tiles ~200x100 like the board: studio icon tile (studio accent bg), name, one-line hint, check badge top-right, accent border when picked; footnote "You can add or hide studios anytime." only (drop the second sentence).
2. Step 3: title "Pick your look", 4x2 theme tiles (Mirage, Studio Dark, Hardware, Light, Gray, Pink, System, High contrast â€” those that exist) with live mini previews, accent dots row under them. Remove the Theme dropdown, "Theme previews" label and Music surfaces dropdown from this step (they stay in Settings > Appearance). No scrolling at 1440x900.
3. Step 4: title "Create your profile"; Name field; "Protect with a PIN or password" opens the existing App lock dialog (security unchanged); right column = two compact info cards (Encrypted on this device / Private Browsing) of 2 lines each; long explanations behind a "?" (help-text rule). Harness moves the mouse away before shooting (no tooltip in shots).
4. Re-shoot all steps (Mirage theme for the side-by-side), recompose onboarding-*.png, gate checklist, typecheck, full npm test, build, git add -f planning files.
