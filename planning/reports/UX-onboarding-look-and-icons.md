# UX-onboarding-look-and-icons

Agent: Claude
Result: done

## What
- Step 2 (SetupWizard.tsx): tiles use the existing `Icon` (video/music/combined from components/icons.tsx) on a studio-accent gradient (`STUDIO_ACCENT`), tiles 200 px wide, check badge top-right, footnote reduced to "You can add or hide studios anytime."
- Step 3: title "Pick your look"; 4x2 grid of theme preview tiles (Follow system, Mirage, Studio Dark, Hardware, Light, Gray, Pink, High contrast as a switch tile) and an accent dot row. Theme dropdown, "Theme previews" label and Music surfaces dropdown removed from this step (still in Settings > Appearance, which still uses AppearanceSettings). Saved at once as before.
- Step 4: title "Create your profile"; Name field; two compact info cards (Encrypted on this device with the existing "Protect with a PIN or password" link that opens the unchanged App lock dialog; Private Browsing); long text behind a "?" Popover.
- Harness `ux-onboarding-steps-shot.mjs`: mouse moved away and focus blurred before each shot (no tooltip), step 3 now shoots Mirage default, then Light, then High contrast (`-hc.png`).
- `scripts/qa-ui/control-allowlist.json`: SetupWizard raw controls 32 -> 34 (the theme/accent buttons now live in the wizard instead of the embedded AppearanceSettings).

## Evidence
- `npm run typecheck`: ok. `npm run build`: ok.
- `npm test`: 2874 tests, 2872 pass, 1 fail (qaUi controls allowlist, SetupWizard 34 vs 32), 1 skipped; after the allowlist bump `test/ui/qaUi.test.ts` 6 pass 0 fail.
- Harness `ux-onboarding-steps-shot.mjs`: all PASS at 2560x1440, 3440x1440 and 1366x768 (6 steps, no scroll, action row inside, Light/High contrast saved, PIN via dialog, chooser asks PIN).
- Shots: planning/app/shots/onboarding-step{2,3,4}-*.png and onboarding-2560x1440 / 3440x1440; side-by-sides planning/reports/fidelity/onboarding-{make,look,profile}.png.

## Not done / notes
- Step 4 shot is taken after the harness picked Light + High contrast on step 3, so it shows the light theme.
- The name field still shows its existing short helper text under the input.
- The 150% scale run was not repeated (only the three sizes).
