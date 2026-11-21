# Task

Status: queued
Id: FIX-LIVE-privacy-review
Release: 1.7.0
Lane: A
Model: opus
Size: small
Overlap-ok: yes
Depends: UIREVIEW-LIVE-privacy
Owns: src/renderer/src/components/live/LiveWorkspace.tsx; src/shared/live/privacyCurtain.ts; test/live-privacy.test.ts; planning/app/checks/live-privacy-ui.mjs; planning/reports/FIX-LIVE-privacy-review.md; docs/help/live/README.md; docs/help/live/images/
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; hardware settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-privacy.test.ts test/live-ipc.test.ts
Patent: none

# Goal
Fix the medium differences in planning/reports/UIREVIEW-LIVE-privacy.md. Live stays dark behind `liveStudio`. Do not use the Live board (none); follow ux-guidelines and shared tokens.

# Checkpoints
1. M1: the safe slate must read as a deliberate privacy slate in every theme (large centred "Privacy" / "Be right back" text using theme-independent contrast on the dark slate, since the slate is program output). Done when: Mirage, Light, HC and one more theme shot at 1366x768 each show legible slate text; Read the shots.
2. M2: show the shortcut (tooltip or shortcut chip per shared Button behaviour) on the curtain button. Done when: a shot or test proves Mod+Shift+H is visible/discoverable.
3. M4 + L1: on activation show a short non-blocking note naming the safe scene and the scene restored on lift; mark the safe scene as system-owned (not deletable while curtain active). Done when: unit test + shot.
4. M3: add harness shots: curtain off, curtain on while recording (Stop visible and enabled), and the notification-warn notice. Done when: ALL PASS and shots Read.
5. L2 (optional, if cheap): pick a curtain-on tone distinct from Record.

# Manager decisions
- Only one fix round (review-loop cap). A new review `1200b22b-UIREVIEW-LIVE-privacy.md` follows this task.
- Never create OWNER-PRESENT/QUIET; null-device only.
