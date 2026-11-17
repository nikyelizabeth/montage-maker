Status: ready
Model: opus
Id: UX-accent-matched-branding-and-avatar-b
Release: 1.6.10
Lane: A
Size: small
Depends: UX-accent-matched-branding-and-avatar (done)
Owns: src/renderer (ProfileManagerDialog PictureChoice, appearance/brand), test/ui, docs/help/settings
Must-not-touch: login/sign-in screen branding, exported media, installer/app icons, profile encryption code paths
Tests: npm run typecheck, qa:ui across ALL themes (accent-tinted logo contrast), full npm test before last commit

# Goal
Finish what the parent build left: (1) harness shots of Appearance "Match logo and AI button" and Profile Picture mode/Add-a-profile step in every theme, contrast check of the accent-tinted logo and AI button in all themes; (2) Library picture source only if a library listing API is reachable from the dialog, else keep it hidden.

## Checkpoints
1. Shots (planning/app/checks, isolated MM_DATA) for Appearance match on/off and the picture chooser; done when files exist and Read of each looks right in Mirage, Light, High contrast, Pink.
2. `npm run qa:ui` (nightly matrix serial, or the themes touched) shows no new high finding for brand match; done when the report quotes the result.
3. Library source: done when it lists library pictures through an existing API or is documented as hidden.

## Manager decisions (already made)
- Shared Checkbox/Button/Slider used; the native file input keeps a `qa-ui-allow` mark because no shared file control exists.
- Skipping a picture keeps initials; stored via the existing protected profile storage only.
