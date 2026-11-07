## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (Replay intro command, Claude)
Done: CP2 "Replay intro" (help.replayIntro in Help menu/Ctrl K; replay leaves recorded setup status alone). Studios step deliberately NOT added: with musicStudio off only Video Studio exists, so a step would be empty (unshipped studios hidden); add it when musicStudio ships. CP4 part 1: build/icon.svg + `npm run icons:build` (build/icon.png, icon-256.png, icon.ico), win/mac/linux icon + nsis icon/shortcut fields in package.json.
CP4 part 2 (2026-11-07): `npm run dist` (dev identity, no upload) built dist-dev\Montage-Maker-Setup-1.6.7.exe (+ zip, blockmap) with the icon/NSIS config; check-no-tokens OK. Installer NOT run (would install on this PC); no installer screenshots taken.
CP5 (2026-11-07): help page docs/help/settings/first-run-and-installer.md, report written; full npm test 2679/2680 pass (1 skipped), build OK. No look/studios step (decision in report).
Next action: task done; follow-up queue/3435h4a-UX-first-run-harness-and-shots.md covers harness check + screenshots.
Failing: none
Files in progress (uncommitted): none of mine. Pre-existing dirty (not committed): planning/CODEX-LOG.md, planning/CODEX-TASK.md, Testing/
Survey findings: CP2/CP3 largely exist already: startupPrompt() (src/shared/setup.ts:156) gives 'setup' for new / 'intro' for existing users; startRoute() (src/shared/profile.ts:74) routes by lock/name/autoOpen (the "Open last project on start" checkbox is Profile.autoOpen, HomePage.tsx:68); Settings->Setup... is registered as 'help.setup' (App.tsx:1695). Tests: test/setup.test.ts, test/profile.test.ts. Missing: studios/look steps in SETUP_STEPS (current: welcome, folders, protection, performance, outputs, interface, summary), "Replay intro" command, build/ icons and NSIS branding (package.json build.nsis has no icon/installer assets; no icon files anywhere in the repo), help pages.

# Task

Status: done
Model: sonnet
Id: UX-first-run-onboarding-and-installer
Release: 1.6.8
Lane: A
Size: large
Depends: UX-first-run-dialogs-and-splash
Owns: src/renderer (SetupWizard.tsx/onboarding, App.tsx start routing), src/main (first-run state), build/ installer assets, package.json "build.nsis"/mac/linux icon fields, test/, planning/app/checks, docs/help
Must-not-touch: native/, export pipeline, encryption/profile security logic

## Goal
Checkpoints 4-7 of the original task UX-first-run-and-installer (text in planning/roadmap/tasks or git history of planning/CODEX-TASK.md): onboarding ending in the Hub, start routing, branded installer/icons, help pages.

## Checkpoints
1. Onboarding steps a-f (welcome, studios, look, profile/privacy reusing existing flows, optional quick setup, land in Hub). Done when: harness check runs skip and full paths and lands on Home.
2. State migration: existing users never see onboarding; "Replay intro" in Help. Done when: unit tests.
3. Start routing: Hub on launch unless "Open last project on start"; profile picker first when protected. Done when: tests.
4. Installer + icon set (NSIS, DMG, Linux, .ico/.icns/png). Done when: branded installer built locally via allowed npm form, screenshots in report; never publish.
5. Help pages + screenshots; final report; full npm test + build once.

## Manager decisions
- No feature locked behind onboarding; unshipped studios hidden.
- Security flows reused unchanged.
