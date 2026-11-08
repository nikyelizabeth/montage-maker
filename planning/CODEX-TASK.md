## STATE (updated 2026-11-08 by Claude)
Last commit: pending UX-browser-shot-page-capture commit (see report planning/reports/UX-browser-shot-page-capture.md)
Done: checkpoint 1 (page pixels captured), checkpoint 2 (browser.png recomposed, SIGNOFF line added), checkpoint 3 (typecheck, npm test 2873 pass 0 fail 1 skip, build ok)
Next action: none; task complete
Failing: none
Files in progress (uncommitted): planning/reports/fidelity/SIGNOFF.md (other sessions' uncommitted lines, not committed by this task)

# Task

Status: done
Model: haiku
Id: UX-browser-shot-page-capture
Release: 1.6.8
Lane: A
Size: small
Depends: UX-browser-shot-and-panel
Owns: planning/app/checks/ux-browser-fidelity-shot.mjs, planning/app/checks/assets/browser-fid-page.html, planning/reports/fidelity/browser.png, planning/reports/UX-browser-shot-page-capture.md
Must-not-touch: browser security/session code, native/, src/main/browser.ts

## Why
Parent UX-browser-shot-and-panel (checkpoint 1, partial). The Media side panel now lists the test page's three images (harness reports items: 3), but planning/app/shots/browser-fidelity.png still shows a blank page area. The harness shot captures only the renderer; the test page is a native page view that the screenshot does not include, so the page pixels never reach browser.png. The board (BrowserV3.png) shows the page.

## Manager decisions
- Do not change main-process browser code to add a capture hook. Find the least invasive way to capture the native page view from the harness (for example the page's own remote-debugging target, or a second capture of the page at its bounds) and keep it inside planning/app/checks.
- If no harness-only way exists, write "Not done" in the report with the reason and leave browser.png as is. Do not fake the page.

## Checkpoints
1. Capture the test page area (native view) into planning/app/shots/browser-fidelity-page.png, or prove that the harness cannot. Done when the file shows the test page's cards and images, or the report records the blocker.
2. If checkpoint 1 succeeded: recompose planning/reports/fidelity/browser.png with `npm run fidelity:compose -- planning/app/shots/browser-fidelity.png planning/designs/concept/BrowserV3.png planning/reports/fidelity/browser.png` (app left, board right) and update SIGNOFF.md. Done when the file is recomposed and the page is visible in the app half.
3. Run `npm run typecheck`, then `npm test` once before the last commit. Commit with `1.6.8 UX: UX-browser-shot-page-capture ... (Claude)` and update CODEX-LOG.md.
