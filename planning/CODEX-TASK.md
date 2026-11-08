## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (BRAND CP1+CP2)
Done: CP1 (BrandMark/Wordmark/BrandLockup in Header, Home, Lock; test/brandAssets.test.ts 4/4), CP2 (build/icon.svg A4 tile + icon-micro.svg, make-icons.mjs, icon.png/256/ico regenerated, package.json still points at them)
Next action: CP3 remaining: brand in SetupWizard/About/update dialogs/splash, watermark on Home/Login, fixture thumbnails, fidelity PNGs in planning/reports/fidelity/brand-*.png, report, full npm test + build.
Failing: none
Files in progress (uncommitted): none of mine; pre-existing dirty: planning/app/checks/ux-click-count.mjs, deleted queue files, Testing/

# Task

Status: ready
Model: sonnet
Id: BRAND-logo-icons-images
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: build/ (icon.svg, icon.png, icon-256.png, icon.ico + new sizes), src/renderer (BrandMark/Wordmark components, icons.tsx logo, Header, HomePage, LockScreen, SetupWizard, dialogs, splash), electron main window/tray icon paths, scripts/ (icon generation), fixture media thumbnails
Must-not-touch: native/, encryption/unlock logic, export pipeline, project data format

## Goal
Manager audit 20:08 PT: the FINAL logo (owner 04:30 PT, roadmap/DECISION-2026-11-07-visual-design-standard.md: A1 Sharp Peaks mark + MONTAGE MIRAGE capitals wordmark with gradient MIRAGE; A4 tile app icon) is NOT in the product. build/icon.svg is still the old purple/blue play-button icon, the in-app "logo" icon is a generic path (icons.tsx), and HomePage/LockScreen show the name as plain text.
Source of truth: planning/designs/concept/LogoOptical.dc.html symbols `full`, `simple`, `micro`, `tile` (copy the exact SVG paths, gradient #FF4F9A -> #9B7BFF, stroke widths, optical sizes) and LogoLockup.png for the wordmark (MONTAGE bold, MIRAGE light with gradient, letter spacing).
1. Shared <BrandMark size> (picks micro <=16 px, simple <=48 px, full above) and <Wordmark variant="inline|stacked"> components; replace every plain-text brand and the generic logo icon: menu row/top bar, Home, Login/lock, onboarding, About, update dialogs, splash/intro, installer UI where possible; faint watermark on Home and Login as on HomeV2/Login boards.
2. App icon = A4 tile: regenerate build/icon.svg from the `tile` symbol, then icon.png 1024, icon-256.png, icon.ico (16/24/32/48/64/128/256), Linux PNG set, macOS icns if the packaging uses it; window icon, taskbar, tray, installer + uninstaller icons, installer header/sidebar art, favicon for any web views. Use only tools already in devDependencies or a small script you write (no new GPL deps).
3. Images: Create-card icon tiles, kind badges and template thumbnails consistent with the boards; fixture projects get real cover thumbnails and waveforms generated from fixture media so screenshots are never blank.
4. Evidence (FIDELITY-GATE): side-by-side PNGs in planning/reports/fidelity/brand-*.png: mark at 16/24/32/64/128 vs LogoOptical.png, wordmark vs LogoLockup.png, app icon (ico frames montage) vs tile, Windows taskbar/titlebar harness shot, Home + Login headers. Manager signs off in reports/fidelity/SIGNOFF.md.

## Checkpoints
1. BrandMark/Wordmark components + replacements (grep proves no plain-text brand left outside tests) with unit tests.
2. Icon generation script + regenerated build icons; packaging config still points at them; build OK.
3. Images/fixture thumbnails; evidence PNGs; report planning/reports/BRAND-logo-icons-images.md; typecheck, full npm test + build. Status: done (manager signs off separately).
