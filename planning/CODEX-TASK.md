## STATE (updated 2026-11-07 by claude)
Last commit: 8aa5560e 1.6.8 UX: remove dead .split-playhead CSS
Done: -b CP1; -c CP1 verified (no code change needed: HubView already has icon tiles + kind badges, scripts/fixture-demo.mjs already writes 8 real ffmpeg cover JPGs, planning/reports/fidelity/home.png shows 8 recents with covers and none blank). Flag-gated tiles (Live/Image/Document) stay hidden until real.
Next action: CP3: run full npm test + build, write planning/reports/BRAND-logo-icons-images.md, set Status done. (CP2 done: planning/app/checks/brand-window-icon-shot.mjs, planning/reports/fidelity/brand-window-icons.png; native OS titlebar/taskbar cannot be captured via CDP; packaged exe embeds build/icon.ico; NSIS already uses icon.ico for installer/uninstaller/header.)
Failing: none
Files in progress (uncommitted): none (planning/CODEX-LOG.md, CODEX-REPORT.md and Testing/ were dirty before this session and are not mine)

# Task

Status: ready
Model: sonnet
Id: BRAND-logo-icons-images-c
Release: 1.6.8
Lane: A
Size: large
Depends: BRAND-logo-icons-images-b
Owns: src/renderer (Create-card tiles, kind badges, template thumbnails), scripts/ (fixture thumbnail generation), planning/reports/fidelity/brand-*.png, planning/reports/BRAND-logo-icons-images.md
Must-not-touch: native/, encryption/unlock logic, export pipeline, project data format

## Already done
- BRAND-logo-icons-images-b CP1 (commit 363f4723): lockup in About/Updates dialog and update-flow dialogs; SetupWizard hero, Header, Home, Login and LoginWatermark already existed. typecheck ok, brandAssets 4/4.

## Manager decisions already made
- Same as the -b task (fixed .brand-wordmark colours, role="img"+aria-label, useId gradient ids).
- UpdateNotice (toast) stays text-only: a lockup in a small notice would crowd it; the dialogs carry the brand.

## Checkpoints
1. Create-card icon tiles, kind badges, template thumbnails per boards; fixture projects get real cover thumbnails and waveforms generated from fixture media. Done when: fixture Home screenshot shows no blank thumbnails.
2. Window/taskbar/tray icon verified in harness (titlebar + taskbar shot); installer header/sidebar art if the NSIS config supports it. Done when: harness shot saved.
3. Evidence PNGs planning/reports/fidelity/brand-*.png (mark at 16/24/32/64/128 vs LogoOptical.png, wordmark vs LogoLockup.png, ico frames vs tile, Home + Login headers), report planning/reports/BRAND-logo-icons-images.md, typecheck, full npm test + build. Status: done.
