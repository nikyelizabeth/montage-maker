## STATE (updated 2026-11-07 by claude)
Last commit: see git log (CP7 fonts; CP6 was d9505513)
Done: CP7 (.onb-card Inter body, Space Grotesk on h1-h3/tagline/tile names via --font-family-display), CP6 (step 5 rows: left accent bar, panel card, Change link on Video row opening Folders expander; Music row has no Change/Test sound yet = MISSING; START HERE strip on Home not verified), CP5 (step 4 two columns: form left, bordered info card right; PIN lives behind the existing App lock link, no inline PIN field added - MISSING vs board), CP4 (step 3: 4x2 theme preview tile grid via .onb-look CSS, bigger accent dots; existing tiles/accents reused, 7 themes + High contrast checkbox, Advanced expander kept), CP1 (640x420 card, dots, Skip top-right, Back+Continue), CP2 (welcome hero), CP3 (step 2 tile grid: icon tile, check badge, accent border, footnote; only Video/Music/Combined exist as studios, Live/Image/Documents tiles omitted = MISSING until those studios exist; icon is a letter placeholder, no per-studio icon asset yet)
Next action: CP8 re-shoot six steps (planning/hw.ps1 check), recompose planning/reports/fidelity/onboarding-*.png, update checklist, full npm test + npm run build.
Failing: none (typecheck ok, setupWizardSteps 2/2)
Files in progress (uncommitted): none of mine; CODEX-TASK.md/CODEX-LOG.md/queue deletions were dirty on entry

# Task

Status: ready
Model: sonnet
Id: UX-onboarding-visual-match
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: src/renderer/src/components/SetupWizard.tsx and its CSS (.onb-*)
Must-not-touch: profile/encryption logic, settings keys, native/

## Goal
Manager fidelity review 2026-11-07 21:02 PT of planning/reports/fidelity/onboarding-*.png (Onboarding.png left, app right): the 6-step flow exists and works, but it does not look like the mockup. Make each step look like its panel in planning/designs/concept/Onboarding.png. Keep all existing options (they stay inside Advanced expanders); no feature changes.

## Checkpoints (one commit each)
1. Frame: a centred card about 640x420 (not the full-width 800+ px panel with a big empty area). Progress = 6 small dots under the content (filled = done/current), not the row of six text labels. Skip as a small link top-right of the card. Footer: Back (ghost) + Continue (pink) right-aligned; "Finish later" / "Use the defaults" become one small "Skip setup" ghost button on step 1 only, as in the mockup.
2. Step 1 Welcome: logo symbol, stacked MONTAGE / MIRAGE wordmark (lockup spec), one line tagline, "Get started" + "Skip setup", soft logo watermark behind. Move the Quick/Advanced explanation and "Advanced: which mode to start in" to step 5 (Quick setup) as an Advanced expander.
3. Step 2 What to make: 3x2 grid of studio tiles (icon tile in the studio accent, name, one-line hint, check badge top-right, accent border when picked). Show built studios (Video, Music, Combined) as pickable; Live / Image / Documents tiles only if those studios exist, else omit and list MISSING + task id. Footnote "You can add or hide studios anytime."
4. Step 3 Pick your look: 4x2 theme preview tiles (Mirage, Studio Dark, Hardware, Light, Gray, Pink, System, High contrast â€” only themes that exist) + accent dots row.
5. Step 4 Profile: two columns â€” form left (Name, PIN checkbox, PIN field), info cards right (Encrypted on this device; Private Browsing).
6. Step 5 Quick setup: one row per picked studio with a left accent bar, setting summary and a Change / Test sound link; "Skip all" link. Step 6 lands on Home with the START HERE strip.
7. Fonts: Space Grotesk titles, Inter body (bundled fonts from 3444b53).
8. Re-shoot all six steps, recompose planning/reports/fidelity/onboarding-*.png, update the Onboarding checklist (PASS or MISSING + task id only), typecheck, npm test, build.

## Done when
Each step's side-by-side matches its mockup panel in layout, size and components; checklist has no FAIL.
