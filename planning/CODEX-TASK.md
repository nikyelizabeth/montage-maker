## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 BRAND: lockup in About/Updates + update-flow dialogs
Done: CP1 (SetupWizard hero, Header/Home/Login, watermark already existed; About + InstallUpdateFlow lockup added; typecheck ok, brandAssets 4/4)
Next action: CP2 create-card tiles, kind badges, template thumbnails, fixture cover thumbnails.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: BRAND-logo-icons-images-b
Release: 1.6.8
Lane: A
Size: large
Depends: BRAND-logo-icons-images
Owns: src/renderer (BrandMark usage in SetupWizard, About/Updates dialogs, update notices, splash/intro, Home/Login watermark, Create-card tiles, kind badges, template thumbnails), scripts/ (fixture thumbnail generation), planning/reports/fidelity/brand-*.png, planning/reports/BRAND-logo-icons-images.md
Must-not-touch: native/, encryption/unlock logic, export pipeline, project data format

## Already done (BRAND-logo-icons-images, commits dfdac961, 467f8bab)
- src/renderer/src/components/BrandMark.tsx: BrandMark (micro<=16, simple<=48, full), Wordmark, BrandLockup; used in Header, HomePage, LockScreen.
- build/icon.svg (A4 tile), build/icon-micro.svg (tileMicro for <=24 px), scripts/make-icons.mjs regenerated icon.png/icon-256.png/icon.ico (16..256); package.json still points at them.
- test/brandAssets.test.ts 4/4; full test suite 0 fail; typecheck, build ok.

## Manager decisions already made
- Brand gradient colours live in a fixed `.brand-wordmark` rule (not theme tokens): test/theme.test.ts requires every :root colour var to have a theme constant.
- Wordmark spans carry role="img" + aria-label (axe aria-prohibited-attr otherwise).
- Use `useId`-scoped gradient ids so several BrandMarks on one page do not clash.

## Checkpoints
1. Brand in SetupWizard header, About/Updates dialog, UpdateNotice/InstallUpdateFlow header, splash/intro; faint watermark (BrandMark full, low opacity) on Home and Login. Done when: grep shows no plain-text brand heading left outside sentences/tests; a11yKeyboard + brandAssets pass.
2. Create-card icon tiles, kind badges, template thumbnails per boards; fixture projects get real cover thumbnails and waveforms generated from fixture media. Done when: fixture Home screenshot shows no blank thumbnails.
3. Window/taskbar/tray icon verified in harness (shot of titlebar + taskbar); installer header/sidebar art if the NSIS config supports it. Done when: harness shot saved.
4. Evidence PNGs in planning/reports/fidelity/brand-*.png (mark at 16/24/32/64/128 vs LogoOptical.png, wordmark vs LogoLockup.png, ico frames vs tile, Home + Login headers), report planning/reports/BRAND-logo-icons-images.md, typecheck, full npm test + build. Status: done (manager signs off separately).
